import { Router } from 'express';
import prisma from '../db/index.js';
import { authenticate, requireOwnership } from '../middleware/auth.js';
import { slugParam, staffNameRule, numericIdParam, handleValidationErrors } from '../middleware/validate.js';

const router = Router();

router.get('/:slug', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const restaurant = await prisma.restaurant.findUnique({ where: { slug: req.params.slug } });
    if (!restaurant) return res.json([]);
    const staffData = restaurant.staff ? JSON.parse(restaurant.staff) : [];
    res.json(staffData);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/:slug', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const { role, phone, email, active } = req.body;
    if (!role) return res.status(400).json({ error: 'Role is required' });
    if (typeof role !== 'string' || role.length > 50) return res.status(400).json({ error: 'Invalid role' });

    const restaurant = await prisma.restaurant.findUnique({ where: { slug: req.params.slug } });
    if (!restaurant) return res.status(404).json({ error: 'Restaurant not found' });

    const staffData = restaurant.staff ? JSON.parse(restaurant.staff) : [];

    if (!Array.isArray(staffData)) {
      return res.status(500).json({ error: 'Invalid staff data format' });
    }

    const newMember = {
      id: Date.now(),
      role: role.trim(),
      name: req.body.name || '',
      phone: phone || '',
      email: email || '',
      active: active !== false,
    };

    staffData.push(newMember);
    await prisma.restaurant.update({ where: { slug: req.params.slug }, data: { staff: JSON.stringify(staffData) } });
    res.json(newMember);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.put('/:slug/:id', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  numericIdParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const restaurant = await prisma.restaurant.findUnique({ where: { slug: req.params.slug } });
    if (!restaurant) return res.status(404).json({ error: 'Restaurant not found' });

    let staffData = restaurant.staff ? JSON.parse(restaurant.staff) : [];
    if (!Array.isArray(staffData)) return res.status(500).json({ error: 'Invalid staff data format' });

    const targetId = parseInt(req.params.id);
    const exists = staffData.some(s => s.id === targetId);
    if (!exists) return res.status(404).json({ error: 'Staff member not found' });

    const allowedFields = ['role', 'name', 'phone', 'email', 'active'];
    const filteredUpdates = {};
    for (const key of Object.keys(req.body)) {
      if (allowedFields.includes(key)) {
        filteredUpdates[key] = req.body[key];
      }
    }

    staffData = staffData.map(s => s.id === targetId ? { ...s, ...filteredUpdates } : s);
    await prisma.restaurant.update({ where: { slug: req.params.slug }, data: { staff: JSON.stringify(staffData) } });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:slug/:id', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  numericIdParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const restaurant = await prisma.restaurant.findUnique({ where: { slug: req.params.slug } });
    if (!restaurant) return res.status(404).json({ error: 'Restaurant not found' });

    let staffData = restaurant.staff ? JSON.parse(restaurant.staff) : [];
    if (!Array.isArray(staffData)) return res.status(500).json({ error: 'Invalid staff data format' });

    const targetId = parseInt(req.params.id);
    const exists = staffData.some(s => s.id === targetId);
    if (!exists) return res.status(404).json({ error: 'Staff member not found' });

    staffData = staffData.filter(s => s.id !== targetId);
    await prisma.restaurant.update({ where: { slug: req.params.slug }, data: { staff: JSON.stringify(staffData) } });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
