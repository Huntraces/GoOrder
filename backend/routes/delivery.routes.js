import { Router } from 'express';
import { body } from 'express-validator';
import prisma from '../db/index.js';
import { authenticate, requireOwnership } from '../middleware/auth.js';
import { audit } from '../services/auditLog.js';
import { slugParam, executiveNameRule, phoneRule, emailRule, executiveStatusRule, isActiveRule, addressRule, instructionsRule, coordinateLatRule, coordinateLngRule, executiveIdBodyRule, idParam, deliveryStatusRule, numericIdParam, simulateNameRule, handleValidationErrors } from '../middleware/validate.js';

const router = Router();

router.get('/executives/:slug', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const executives = await prisma.deliveryExecutive.findMany({
      where: { restaurantSlug: req.params.slug },
      orderBy: { name: 'asc' },
    });
    res.json(executives);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/executives/:slug', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  executiveNameRule,
  phoneRule,
  handleValidationErrors,
], async (req, res) => {
  const { name, phone, email } = req.body;
  try {
    const executive = await prisma.deliveryExecutive.create({
      data: {
        name: name.trim(),
        phone,
        email: email || null,
        status: 'available',
        restaurantSlug: req.params.slug,
      },
    });
    res.json({ success: true, executive });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.put('/executives/:slug/:id', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  numericIdParam,
  executiveNameRule,
  phoneRule,
  executiveStatusRule,
  isActiveRule,
  handleValidationErrors,
], async (req, res) => {
  const { name, phone, email, status, isActive } = req.body;
  try {
    const existing = await prisma.deliveryExecutive.findUnique({ where: { id: parseInt(req.params.id) } });
    if (!existing) return res.status(404).json({ error: 'Executive not found' });

    const updateData = {};
    if (name !== undefined) updateData.name = name.trim();
    if (phone !== undefined) updateData.phone = phone;
    if (email !== undefined) updateData.email = email || null;
    if (status !== undefined) updateData.status = status;
    if (isActive !== undefined) updateData.isActive = isActive;

    const executive = await prisma.deliveryExecutive.update({
      where: { id: parseInt(req.params.id) },
      data: updateData,
    });
    res.json({ success: true, executive });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/executives/:slug/:id', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  numericIdParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const existing = await prisma.deliveryExecutive.findUnique({ where: { id: parseInt(req.params.id) } });
    if (!existing) return res.status(404).json({ error: 'Executive not found' });

    await prisma.delivery.updateMany({
      where: { executiveId: parseInt(req.params.id) },
      data: { executiveId: null, status: 'pending' },
    });
    await prisma.deliveryExecutive.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ success: true });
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
    const deliveries = await prisma.delivery.findMany({
      where: { order: { restaurantSlug: req.params.slug } },
      include: {
        order: { include: { items: true } },
        executive: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(deliveries);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/assign', authenticate, [
  body('orderId').trim().notEmpty().withMessage('Order ID is required'),
  handleValidationErrors,
], async (req, res) => {
  const { orderId, executiveId, deliveryAddress, deliveryInstructions } = req.body;
  try {
    const order = await prisma.order.findUnique({ where: { id: orderId }, select: { restaurantSlug: true } });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (req.user.role !== 'admin' && order.restaurantSlug !== req.user.restaurantSlug) {
      return res.status(403).json({ error: 'Access denied' });
    }
    const existing = await prisma.delivery.findUnique({ where: { orderId } });
    let delivery;
    if (existing) {
      const updateData = {};
      if (executiveId) updateData.executiveId = parseInt(executiveId);
      else updateData.executiveId = null;
      updateData.status = executiveId ? 'assigned' : 'pending';
      if (deliveryAddress) updateData.deliveryAddress = deliveryAddress;
      if (deliveryInstructions) updateData.deliveryInstructions = deliveryInstructions;

      delivery = await prisma.delivery.update({
        where: { orderId },
        data: updateData,
        include: { executive: true, order: true },
      });
    } else {
      delivery = await prisma.delivery.create({
        data: {
          orderId,
          executiveId: executiveId ? parseInt(executiveId) : null,
          status: executiveId ? 'assigned' : 'pending',
          deliveryAddress: deliveryAddress || '',
          deliveryInstructions: deliveryInstructions || '',
        },
        include: { executive: true, order: true },
      });
    }
    if (executiveId) {
      await prisma.deliveryExecutive.update({
        where: { id: parseInt(executiveId) },
        data: { status: 'busy' },
      });
    }
    const io = req.app.get('io');
    if (io) {
      io.to(`order-${orderId}`).emit('delivery-update', delivery);
    }
    res.json({ success: true, delivery });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.put('/status', authenticate, [
  body('orderId').trim().notEmpty().withMessage('Order ID is required'),
  deliveryStatusRule,
  handleValidationErrors,
], async (req, res) => {
  const { orderId, status, pickupTime, deliveredTime } = req.body;
  try {
    const order = await prisma.order.findUnique({ where: { id: orderId }, select: { restaurantSlug: true } });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (req.user.role !== 'admin' && order.restaurantSlug !== req.user.restaurantSlug) {
      return res.status(403).json({ error: 'Access denied' });
    }
    const updateData = { status };
    if (pickupTime) updateData.pickupTime = new Date(pickupTime);
    if (deliveredTime) updateData.deliveredTime = new Date(deliveredTime);

    const delivery = await prisma.delivery.update({
      where: { orderId },
      data: updateData,
      include: { executive: true, order: true },
    });
    if (status === 'delivered' && delivery.executiveId) {
      await prisma.deliveryExecutive.update({
        where: { id: delivery.executiveId },
        data: { status: 'available' },
      });
    }
    if (status === 'picked_up' && delivery.executiveId) {
      await prisma.deliveryExecutive.update({
        where: { id: delivery.executiveId },
        data: { status: 'busy' },
      });
    }
    const io = req.app.get('io');
    if (io) {
      io.to(`order-${orderId}`).emit('delivery-update', delivery);
    }
    res.json({ success: true, delivery });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.put('/location', authenticate, [
  executiveIdBodyRule,
  coordinateLatRule,
  coordinateLngRule,
  handleValidationErrors,
], async (req, res) => {
  const { executiveId, lat, lng } = req.body;
  try {
    const existing = await prisma.deliveryExecutive.findUnique({ where: { id: executiveId }, select: { restaurantSlug: true } });
    if (!existing) return res.status(404).json({ error: 'Executive not found' });
    if (req.user.role !== 'admin' && existing.restaurantSlug !== req.user.restaurantSlug) {
      return res.status(403).json({ error: 'Access denied' });
    }
    const executive = await prisma.deliveryExecutive.update({
      where: { id: executiveId },
      data: { currentLat: lat, currentLng: lng },
    });
    const io = req.app.get('io');
    if (io) {
      io.emit('executive-location', { executiveId, lat, lng, name: executive.name });
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/simulate/:slug', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  simulateNameRule,
  phoneRule,
  addressRule,
  instructionsRule,
  handleValidationErrors,
], async (req, res) => {
  const { name, phone, address, instructions } = req.body;
  try {
    const menuItems = await prisma.menuItem.findMany({
      where: { restaurantSlug: req.params.slug, isAvailable: true },
    });
    if (menuItems.length === 0) return res.status(400).json({ error: 'No menu items available' });

    const count = 2 + Math.floor(Math.random() * 3);
    const shuffled = [...menuItems].sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, count).map(item => ({
      ...item,
      quantity: 1 + Math.floor(Math.random() * 2),
    }));

    const subtotal = selected.reduce((s, i) => s + i.price * i.quantity, 0);
    const taxRate = 5;
    const tax = Number(((subtotal * taxRate) / 100).toFixed(2));
    const deliveryFee = 30;
    const total = Number((subtotal + tax + deliveryFee).toFixed(2));

    const orderId = `DEMO-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const order = await prisma.order.create({
      data: {
        id: orderId,
        restaurantSlug: req.params.slug,
        tableId: null,
        customerName: name || 'Ravi Kumar',
        customerPhone: phone || '9988776655',
        orderType: 'delivery',
        deliveryAddress: address || 'House 42, Sector 14, Near City Center Mall',
        deliveryInstructions: instructions || 'Call before reaching',
        subtotal,
        tax,
        serviceCharge: 0,
        deliveryFee,
        total,
        status: 'new',
        createdAt: new Date(),
        items: {
          create: selected.map((item) => ({
            menuItemId: item.id,
            name: item.name,
            price: item.price,
            quantity: item.quantity,
          })),
        },
      },
    });

    await prisma.delivery.create({
      data: {
        orderId,
        status: 'pending',
        deliveryAddress: order.deliveryAddress,
        deliveryInstructions: order.deliveryInstructions,
      },
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('order-update', { type: 'new', order });
    }

    res.json({
      success: true,
      orderId,
      order: {
        id: orderId,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        deliveryAddress: order.deliveryAddress,
        items: selected.map(i => ({ name: i.name, quantity: i.quantity, price: i.price })),
        subtotal, tax, deliveryFee, total,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
