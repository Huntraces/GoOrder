import { Router } from 'express';
import { body } from 'express-validator';
import jwt from 'jsonwebtoken';
import prisma from '../db/index.js';
import { authenticate } from '../middleware/auth.js';
import { phoneRule, executiveIdParam, deliveryStatusRule, executiveIdBodyRule, coordinateLatRule, coordinateLngRule, handleValidationErrors } from '../middleware/validate.js';
import { authLimiter } from '../middleware/security.js';

const router = Router();

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-change-in-production';
const JWT_EXPIRY = process.env.JWT_EXPIRY || '24h';

router.post('/login', authLimiter, [
  phoneRule,
  handleValidationErrors,
], async (req, res) => {
  const { phone } = req.body;
  try {
    const executive = await prisma.deliveryExecutive.findFirst({
      where: { phone, isActive: true },
    });
    if (!executive) return res.status(401).json({ error: 'Invalid credentials' });
    const token = jwt.sign(
      { sub: executive.id, restaurantSlug: executive.restaurantSlug, role: 'delivery_partner' },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRY }
    );
    res.json({ success: true, executive, token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:executiveId/deliveries', authenticate, [
  executiveIdParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const targetId = parseInt(req.params.executiveId);
    if (req.user.role !== 'admin' && req.user.sub !== targetId) {
      return res.status(403).json({ error: 'Access denied' });
    }
    const deliveries = await prisma.delivery.findMany({
      where: { executiveId: targetId },
      include: {
        order: { include: { items: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(deliveries);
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
  const { orderId, status } = req.body;
  try {
    const delivery = await prisma.delivery.findUnique({
      where: { orderId },
      include: { executive: true, order: true },
    });
    if (!delivery) return res.status(404).json({ error: 'Delivery not found' });
    if (req.user.role !== 'admin' && delivery.executiveId !== req.user.sub) {
      return res.status(403).json({ error: 'Access denied' });
    }
    const updated = await prisma.delivery.update({
      where: { orderId },
      data: {
        status,
        ...(status === 'picked_up' && { pickupTime: new Date() }),
        ...(status === 'delivered' && { deliveredTime: new Date() }),
      },
      include: { executive: true, order: true },
    });
    if (status === 'delivered' && updated.executiveId) {
      await prisma.deliveryExecutive.update({
        where: { id: updated.executiveId },
        data: { status: 'available' },
      });
    }
    const io = req.app.get('io');
    if (io) {
      io.to(`order-${orderId}`).emit('delivery-update', updated);
    }
    res.json({ success: true, delivery: updated });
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
    if (req.user.role !== 'admin' && req.user.sub !== executiveId) {
      return res.status(403).json({ error: 'Access denied' });
    }
    await prisma.deliveryExecutive.update({
      where: { id: executiveId },
      data: { currentLat: lat, currentLng: lng },
    });
    const io = req.app.get('io');
    if (io) {
      io.emit('executive-location', { executiveId, lat, lng });
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
