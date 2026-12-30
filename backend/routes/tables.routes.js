import { Router } from 'express';
import prisma from '../db/index.js';
import crypto from 'crypto';
import { authenticate, requireOwnership } from '../middleware/auth.js';
import { audit } from '../services/auditLog.js';
import { slugParam, idParam, tableNameRule, tableShapeRule, handleValidationErrors } from '../middleware/validate.js';
import { verifyRateLimit } from '../middleware/security.js';

const TABLE_SECRET = process.env.TABLE_SECRET;
if (!TABLE_SECRET) {
  console.error('[FATAL] TABLE_SECRET environment variable is required. Set it to a long, random string.');
  process.exit(1);
}

function computeToken(restaurantSlug, tableId, tokenVersion = 0) {
  return crypto.createHmac('sha256', TABLE_SECRET)
    .update(`${restaurantSlug}:${tableId}:${tokenVersion}`)
    .digest('hex');
}

export function verifyTableSignature(restaurantSlug, tableId, token, tokenVersion = 0) {
  if (!tableId || !token) return false;
  const expected = computeToken(restaurantSlug, tableId, tokenVersion);
  return crypto.timingSafeEqual ? 
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(token)) :
    expected === token;
}

const router = Router();

router.get('/:slug', [
  slugParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const tables = await prisma.table.findMany({
      where: { restaurantSlug: req.params.slug },
      orderBy: { createdAt: 'asc' },
    });
    const formatted = tables.map(t => ({
      id: t.id,
      name: t.name,
      tableNumber: t.tableNumber,
      x: t.x,
      y: t.y,
      width: t.width,
      height: t.height,
      shape: t.shape,
    }));
    res.json(formatted);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/verify-token', verifyRateLimit, async (req, res) => {
  const { restaurantSlug, tableId, token } = req.body;
  if (!restaurantSlug || !tableId || !token) {
    return res.json({ valid: false });
  }
  if (typeof restaurantSlug !== 'string' || typeof tableId !== 'string' || typeof token !== 'string') {
    return res.json({ valid: false });
  }
  try {
    let table = await prisma.table.findUnique({ where: { id: tableId } });
    if (!table) {
      table = await prisma.table.findUnique({
        where: { tableNumber_restaurantSlug: { tableNumber: tableId, restaurantSlug } },
      });
    }
    if (!table || table.restaurantSlug !== restaurantSlug) {
      return res.json({ valid: false });
    }
    const isValid = verifyTableSignature(restaurantSlug, table.id, token, table.tokenVersion);
    res.json({ valid: isValid });
  } catch (err) {
    res.json({ valid: false });
  }
});

router.post('/:slug/admin-qr-tokens', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const tables = await prisma.table.findMany({
      where: { restaurantSlug: req.params.slug },
      orderBy: { createdAt: 'asc' },
    });
    const formatted = tables.map(t => {
      const token = computeToken(req.params.slug, t.id, t.tokenVersion);
      return {
        id: t.id,
        name: t.name,
        tableNumber: t.tableNumber,
        token,
        tokenVersion: t.tokenVersion,
      };
    });
    res.json(formatted);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:slug', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  tableNameRule,
  handleValidationErrors,
], async (req, res) => {
  const { name } = req.body;
  const tableNumber = name.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

  if (!tableNumber) {
    return res.status(400).json({ error: 'Invalid table name' });
  }

  try {
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug: req.params.slug },
    });

    if (!restaurant) return res.status(404).json({ error: 'Restaurant not found' });

    let table;

    if (restaurant.isDemoMode) {
      table = await prisma.$transaction(async (tx) => {
        await tx.table.deleteMany({ where: { restaurantSlug: req.params.slug } });
        await tx.menuItem.deleteMany({ where: { restaurantSlug: req.params.slug } });
        await tx.order.deleteMany({ where: { restaurantSlug: req.params.slug } });

        await tx.restaurant.update({
          where: { slug: req.params.slug },
          data: { isDemoMode: false },
        });

        return await tx.table.create({
          data: { tableNumber, name: name.trim(), restaurantSlug: req.params.slug, tokenVersion: 0 },
        });
      });
    } else {
      table = await prisma.table.create({
        data: { tableNumber, name: name.trim(), restaurantSlug: req.params.slug, tokenVersion: 0 },
      });
    }

    const token = computeToken(req.params.slug, table.id, 0);

    audit.tables.created(req.params.slug, table.id, name.trim(), req.user?.sub);
    res.json({ success: true, id: table.id, name: name.trim(), token });
  } catch (err) {
    console.error(err);
    if (err.code === 'P2002') {
      return res.status(400).json({ error: 'Table already exists' });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:slug/:id', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  idParam,
  tableShapeRule,
  handleValidationErrors,
], async (req, res) => {
  const { x, y, width, height, shape } = req.body;
  try {
    let table = await prisma.table.findUnique({
      where: { id: req.params.id }
    });

    if (!table) {
      table = await prisma.table.findUnique({
        where: {
          tableNumber_restaurantSlug: {
            tableNumber: req.params.id,
            restaurantSlug: req.params.slug,
          }
        }
      });
    }

    if (!table) return res.status(404).json({ error: 'Table not found' });

    const updateData = {};
    if (x !== undefined && typeof x === 'number' && !isNaN(x)) updateData.x = x;
    if (y !== undefined && typeof y === 'number' && !isNaN(y)) updateData.y = y;
    if (width !== undefined && typeof width === 'number' && !isNaN(width) && width > 0) updateData.width = width;
    if (height !== undefined && typeof height === 'number' && !isNaN(height) && height > 0) updateData.height = height;
    if (shape !== undefined) updateData.shape = shape;

    const updated = await prisma.table.update({
      where: { id: table.id },
      data: updateData,
    });
    res.json({ success: true, table: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:slug/:id', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  idParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    let table = await prisma.table.findUnique({
      where: { id: req.params.id }
    });

    if (!table) {
      table = await prisma.table.findUnique({
        where: {
          tableNumber_restaurantSlug: {
            tableNumber: req.params.id,
            restaurantSlug: req.params.slug,
          }
        }
      });
    }

    if (!table) return res.status(404).json({ error: 'Table not found' });

    await prisma.table.delete({
      where: { id: table.id },
    });
    audit.tables.deleted(req.params.slug, table.id, req.user?.sub);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:slug/:id/regenerate-token', authenticate, requireOwnership((req) => req.params.slug), [
  slugParam,
  idParam,
  handleValidationErrors,
], async (req, res) => {
  try {
    const table = await prisma.table.findUnique({ where: { id: req.params.id } });
    if (!table) return res.status(404).json({ error: 'Table not found' });

    const updated = await prisma.table.update({
      where: { id: req.params.id },
      data: { tokenVersion: { increment: 1 } },
    });

    const newToken = computeToken(req.params.slug, updated.id, updated.tokenVersion);

    audit.tables.qrRegenerated(req.params.slug, updated.id, updated.tokenVersion, req.user?.sub);

    res.json({ success: true, token: newToken, tokenVersion: updated.tokenVersion });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
