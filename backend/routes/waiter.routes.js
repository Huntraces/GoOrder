import { Router } from 'express';
import prisma from '../db/index.js';
import { verifyTableSignature } from './tables.routes.js';
import { authenticate, requireOwnership } from '../middleware/auth.js';
import { slugParam, idParam, serviceTypeRule, handleValidationErrors } from '../middleware/validate.js';
import { qrRateLimit } from '../middleware/security.js';

const router = Router();

router.get('/:slug', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const restaurant = await prisma.restaurant.findUnique({ where: { slug: req.params.slug } });
    if (!restaurant) return res.json([]);
    const requests = restaurant.waiterRequests ? JSON.parse(restaurant.waiterRequests) : [];
    if (!Array.isArray(requests)) return res.json([]);
    res.json(requests);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/:slug', qrRateLimit, [
  slugParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const { tableId } = req.body;
    if (!tableId || typeof tableId !== 'string') {
      return res.status(400).json({ error: 'Table ID is required' });
    }

    const tableToken = req.headers['x-table-token'];
    if (!tableToken || typeof tableToken !== 'string') {
      return res.status(403).json({ error: 'Table token required' });
    }

    let table = await prisma.table.findUnique({
      where: { id: tableId }
    });

    if (!table) {
      table = await prisma.table.findUnique({
        where: {
          tableNumber_restaurantSlug: {
            tableNumber: tableId,
            restaurantSlug: req.params.slug,
          }
        }
      });
    }

    if (!table) {
      console.log(`[QR AUDIT] Waiter request for unknown table — slug=${req.params.slug} tableId=${tableId} ip=${req.ip}`);
      return res.status(400).json({ error: 'Invalid QR Code' });
    }

    if (!verifyTableSignature(req.params.slug, table.id, tableToken, table.tokenVersion)) {
      console.log(`[QR AUDIT] Invalid waiter request token — slug=${req.params.slug} tableId=${table.id} ip=${req.ip}`);
      return res.status(403).json({ error: 'Invalid QR Code' });
    }

    console.log(`[QR AUDIT] Waiter request placed — slug=${req.params.slug} tableId=${table.id} service=${req.body.service || 'help'}`);

    const restaurant = await prisma.restaurant.findUnique({ where: { slug: req.params.slug } });
    const requests = restaurant.waiterRequests ? JSON.parse(restaurant.waiterRequests) : [];
    if (!Array.isArray(requests)) return res.status(500).json({ error: 'Invalid waiter requests data' });

    const newReq = {
      id: Date.now(),
      status: 'pending',
      time: 'just now',
      tableId: table.id,
      service: req.body.service || 'help',
    };
    requests.unshift(newReq);
    await prisma.restaurant.update({ where: { slug: req.params.slug }, data: { waiterRequests: JSON.stringify(requests) } });
    res.json(newReq);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.put('/:slug/:id', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  idParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const restaurant = await prisma.restaurant.findUnique({ where: { slug: req.params.slug } });
    if (!restaurant) return res.status(404).json({ error: 'Restaurant not found' });

    let requests = restaurant.waiterRequests ? JSON.parse(restaurant.waiterRequests) : [];
    if (!Array.isArray(requests)) return res.status(500).json({ error: 'Invalid waiter requests data' });

    const targetId = parseInt(req.params.id);
    const exists = requests.some(r => r.id === targetId);
    if (!exists) return res.status(404).json({ error: 'Waiter request not found' });

    const allowedFields = ['status', 'service'];
    const filteredUpdates = {};
    for (const key of Object.keys(req.body)) {
      if (allowedFields.includes(key)) {
        filteredUpdates[key] = req.body[key];
      }
    }

    requests = requests.map(r => r.id === targetId ? { ...r, ...filteredUpdates } : r);
    await prisma.restaurant.update({ where: { slug: req.params.slug }, data: { waiterRequests: JSON.stringify(requests) } });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
