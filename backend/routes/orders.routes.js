import { Router } from 'express';
import prisma from '../db/index.js';
import { verifyTableSignature } from './tables.routes.js';
import { authenticate, requireOwnership, verifyToken } from '../middleware/auth.js';
import { audit } from '../services/auditLog.js';
import { slugParam, orderIdParam, validateOrderCreate, orderStatusRule, handleValidationErrors } from '../middleware/validate.js';
import { qrRateLimit } from '../middleware/security.js';
import { requireNonRestrictedBody } from '../middleware/subscriptionMiddleware.js';

const router = Router();

const VALID_STATUSES = ['pending', 'pending_payment', 'pending_cash', 'new', 'preparing', 'ready', 'served', 'completed', 'cancelled'];
const VALID_PAYMENT_METHODS = ['upi', 'cash', 'card'];

function sanitizeOrder(o) {
  const normalizedStatus = o.status.toLowerCase();
  return {
    ...o,
    status: normalizedStatus === 'pending' ? 'new' : normalizedStatus,
    timestamp: o.createdAt?.toISOString?.() || o.createdAt,
    items: (o.items || []).map(i => ({
      id: i.menuItemId,
      name: i.name,
      price: i.price,
      quantity: i.quantity,
    })),
  };
}

function getAuthenticatedOwner(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return verifyToken(authHeader.split(' ')[1]);
}

function isAuthorizedOrderOwner(user, targetSlug) {
  if (!user) return false;
  const role = user.rol || user.role;
  const slug = user.rsl || user.restaurantSlug;
  return role === 'admin' || (Boolean(slug) && slug === targetSlug);
}

async function resolveVerifiedTable(restaurantSlug, tableId, tableToken) {
  if (!tableToken || typeof tableToken !== 'string') {
    return { ok: false, status: 403, error: 'Table token required' };
  }

  let table = await prisma.table.findUnique({ where: { id: tableId } });
  if (!table) {
    table = await prisma.table.findUnique({
      where: {
        tableNumber_restaurantSlug: {
          tableNumber: tableId,
          restaurantSlug,
        },
      },
    });
  }

  if (!table) {
    return { ok: false, status: 400, error: 'Invalid QR Code' };
  }

  if (!verifyTableSignature(restaurantSlug, table.id, tableToken, table.tokenVersion)) {
    return { ok: false, status: 403, error: 'Invalid QR Code' };
  }

  return { ok: true, table };
}

function emitOrderEvent(req, type, order) {
  const io = req.app.get('io');
  if (!io || !order) return;
  const sanitized = sanitizeOrder(order);
  io.emit('order-update', { type, order: sanitized });
  if (type === 'status') {
    io.to(`order-${order.id}`).emit('order-status-update', {
      orderId: order.id,
      status: sanitized.status,
    });
  }
}

router.get('/public/:id', [
  orderIdParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: {
        items: true,
        delivery: {
          include: { executive: true },
        },
      },
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json(sanitizeOrder(order));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:slug', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      where: { restaurantSlug: req.params.slug },
      orderBy: { createdAt: 'desc' },
      include: {
        items: true,
        delivery: {
          include: { executive: true },
        },
      },
    });

    res.json(orders.map(sanitizeOrder));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/', qrRateLimit, requireNonRestrictedBody, [
  ...validateOrderCreate,
  handleValidationErrors,
], async (req, res) => {
  const { id, restaurantSlug, tableId, customerName, customerPhone, items, subtotal, tax, serviceCharge, deliveryFee, discount, total, status, timestamp, orderType, deliveryAddress, deliveryInstructions } = req.body;

  try {
    const isDelivery = orderType === 'delivery';
    const ownerUser = getAuthenticatedOwner(req);
    const isOwnerPos = isAuthorizedOrderOwner(ownerUser, restaurantSlug);

    let resolvedTableId = null;
    if (!isDelivery && !isOwnerPos) {
      const tableCheck = await resolveVerifiedTable(restaurantSlug, tableId, req.headers['x-table-token']);
      if (!tableCheck.ok) {
        console.log(`[QR AUDIT] Order rejected (${tableCheck.error}) — slug=${restaurantSlug} tableId=${tableId} ip=${req.ip}`);
        return res.status(tableCheck.status).json({ error: tableCheck.error });
      }
      resolvedTableId = tableCheck.table.id;
      console.log(`[QR AUDIT] Valid order placed — slug=${restaurantSlug} tableId=${resolvedTableId} orderId=${id}`);
    } else if (isOwnerPos && tableId && tableId !== 'counter') {
      const table = await prisma.table.findUnique({ where: { id: tableId } })
        || await prisma.table.findUnique({
          where: { tableNumber_restaurantSlug: { tableNumber: tableId, restaurantSlug } },
        });
      resolvedTableId = table?.id || null;
    }

    const requestedStatus = (status || 'new').toLowerCase();
    const initialStatus = VALID_STATUSES.includes(requestedStatus) ? requestedStatus : 'new';

    const order = await prisma.order.create({
      data: {
        id,
        restaurantSlug,
        tableId: resolvedTableId,
        customerName: customerName || null,
        customerPhone: customerPhone || null,
        subtotal: parseFloat(subtotal) || 0,
        tax: parseFloat(tax) || 0,
        serviceCharge: parseFloat(serviceCharge) || 0,
        deliveryFee: parseFloat(deliveryFee) || 0,
        discount: parseFloat(discount) || 0,
        total: parseFloat(total) || 0,
        orderType: orderType || 'dine-in',
        deliveryAddress: deliveryAddress || '',
        deliveryInstructions: deliveryInstructions || '',
        status: initialStatus,
        createdAt: timestamp ? new Date(timestamp) : new Date(),
        items: {
          create: items.map((item) => ({
            menuItemId: item.id,
            name: item.name,
            price: parseFloat(item.price) || 0,
            quantity: parseInt(item.quantity) || 1,
          })),
        },
      },
      include: {
        items: true,
        delivery: {
          include: { executive: true },
        },
      },
    });

    emitOrderEvent(req, 'new', order);

    res.json({ success: true, orderId: order.id, order: sanitizeOrder(order) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/confirm-payment', qrRateLimit, [
  orderIdParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const paymentMethod = String(req.body?.paymentMethod || 'upi').toLowerCase();
    if (!VALID_PAYMENT_METHODS.includes(paymentMethod)) {
      return res.status(400).json({ error: 'Invalid payment method' });
    }

    const existingOrder = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: {
        items: true,
        delivery: {
          include: { executive: true },
        },
      },
    });
    if (!existingOrder) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const ownerUser = getAuthenticatedOwner(req);
    const isOwner = isAuthorizedOrderOwner(ownerUser, existingOrder.restaurantSlug);

    if (!isOwner && existingOrder.orderType !== 'delivery' && existingOrder.tableId) {
      const tableCheck = await resolveVerifiedTable(
        existingOrder.restaurantSlug,
        existingOrder.tableId,
        req.headers['x-table-token'],
      );
      if (!tableCheck.ok) {
        return res.status(tableCheck.status).json({ error: tableCheck.error });
      }
    }

    const currentStatus = existingOrder.status.toLowerCase();
    if (!['pending_payment', 'pending_cash', 'pending'].includes(currentStatus)) {
      return res.json({ success: true, order: sanitizeOrder(existingOrder) });
    }

    const nextStatus = paymentMethod === 'cash' ? 'pending_cash' : 'new';

    const updatedOrder = await prisma.order.update({
      where: { id: req.params.id },
      data: { status: nextStatus },
      include: {
        items: true,
        delivery: {
          include: { executive: true },
        },
      },
    });

    audit.orders.statusChanged(req.params.id, existingOrder.status, nextStatus, ownerUser?.sub || 'customer');
    emitOrderEvent(req, 'status', updatedOrder);

    res.json({ success: true, order: sanitizeOrder(updatedOrder) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/status', authenticate, [
  orderIdParam,
  orderStatusRule,
  handleValidationErrors,
], async (req, res) => {
  try {
    const newStatus = req.body.status?.toLowerCase();
    if (!newStatus || !VALID_STATUSES.includes(newStatus)) {
      return res.status(400).json({ error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` });
    }

    const existingOrder = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!existingOrder) return res.status(404).json({ error: 'Order not found' });

    if (!isAuthorizedOrderOwner(req.user, existingOrder.restaurantSlug)) {
      console.log(`[AUDIT] IDOR blocked: user=${req.user.sub} slug=${req.user.rsl || req.user.restaurantSlug} targetOrder=${req.params.id} targetSlug=${existingOrder.restaurantSlug} endpoint=${req.method} ${req.originalUrl}`);
      return res.status(403).json({ error: 'Access denied' });
    }

    const oldStatus = existingOrder.status;

    const updatedOrder = await prisma.order.update({
      where: { id: req.params.id },
      data: { status: newStatus },
      include: {
        items: true,
        delivery: {
          include: { executive: true },
        },
      },
    });

    audit.orders.statusChanged(req.params.id, oldStatus, newStatus, req.user?.sub);
    emitOrderEvent(req, 'status', updatedOrder);

    res.json({ success: true, order: sanitizeOrder(updatedOrder) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authenticate, [
  orderIdParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) return res.status(404).json({ error: 'Order not found' });

    if (!isAuthorizedOrderOwner(req.user, order.restaurantSlug)) {
      console.log(`[AUDIT] IDOR blocked: user=${req.user.sub} slug=${req.user.rsl || req.user.restaurantSlug} targetOrder=${req.params.id} targetSlug=${order.restaurantSlug} endpoint=${req.method} ${req.originalUrl}`);
      return res.status(403).json({ error: 'Access denied' });
    }

    await prisma.orderItem.deleteMany({ where: { orderId: req.params.id } });
    await prisma.order.delete({ where: { id: req.params.id } });

    const io = req.app.get('io');
    if (io) {
      io.to(`order-${req.params.id}`).emit('order-status-update', {
        orderId: req.params.id,
        status: 'cancelled',
      });
      io.emit('order-update', {
        type: 'deleted',
        orderId: req.params.id,
        restaurantSlug: order.restaurantSlug,
      });
    }

    res.json({ success: true });
  } catch (err) {
    if (err.code === 'P2025') {
      return res.status(404).json({ error: 'Order not found or already deleted.' });
    }
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
