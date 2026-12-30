import { Router } from 'express';
import prisma from '../../db/index.js';
import { authenticateOwner } from '../../middleware/ownerAuth.js';
import { requireStepUpToken } from '../../middleware/ownerStepUp.js';
import { logOwnerAction } from '../../services/ownerAuditLog.js';
import { sendCriticalActionAlert } from '../../services/ownerNotification.js';
import { parseUserAgent } from '../../utils/uaParser.js';

const router = Router();

/**
 * List all restaurants with search & filtering
 */
router.get('/', authenticateOwner, async (req, res) => {
  const { search, status } = req.query;

  try {
    const restaurants = await prisma.restaurant.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        owners: { select: { email: true, name: true } },
        _count: { select: { tables: true, menuItems: true, orders: true } }
      }
    });

    const subscriptions = await prisma.platformSubscription.findMany();
    const subMap = new Map(subscriptions.map(s => [s.restaurantSlug, s]));

    let result = restaurants.map(r => {
      const sub = subMap.get(r.slug) || { status: 'ACTIVE', planName: r.category, price: 1499 };
      return {
        slug: r.slug,
        name: r.name,
        category: r.category,
        ownerEmail: r.owners?.[0]?.email || 'N/A',
        createdAt: r.createdAt,
        tableCount: r._count.tables,
        menuItemCount: r._count.menuItems,
        orderCount: r._count.orders,
        subscriptionStatus: sub.status,
        planName: sub.planName,
        trialEndsAt: sub.trialEndsAt,
      };
    });

    if (search) {
      const s = search.toLowerCase();
      result = result.filter(r =>
        r.name.toLowerCase().includes(s) ||
        r.slug.toLowerCase().includes(s) ||
        r.ownerEmail.toLowerCase().includes(s)
      );
    }

    if (status && status !== 'all') {
      result = result.filter(r => r.subscriptionStatus === status.toUpperCase());
    }

    res.json({ success: true, count: result.length, restaurants: result });
  } catch (err) {
    console.error('[OWNER RESTAURANTS ERROR]', err);
    res.status(500).json({ error: 'Failed to fetch restaurants' });
  }
});

/**
 * Get detailed restaurant record
 */
router.get('/:slug', authenticateOwner, async (req, res) => {
  const { slug } = req.params;
  try {
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug },
      include: {
        owners: true,
        tables: true,
        _count: { select: { menuItems: true, orders: true, executives: true } }
      }
    });

    if (!restaurant) return res.status(404).json({ error: 'Restaurant not found' });

    const subscription = await prisma.platformSubscription.findUnique({
      where: { restaurantSlug: slug }
    });

    res.json({
      success: true,
      restaurant,
      subscription: subscription || { status: 'ACTIVE', planName: restaurant.category, price: 1499, trialEndsAt: null }
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch restaurant details' });
  }
});

/**
 * Suspend or Activate Restaurant — CRITICAL: requires step-up token
 */
router.put('/:slug/status', authenticateOwner, requireStepUpToken, async (req, res) => {
  const { slug } = req.params;
  const { status, reason } = req.body;

  if (!['ACTIVE', 'SUSPENDED', 'EXPIRED'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  try {
    const existing = await prisma.platformSubscription.findUnique({ where: { restaurantSlug: slug } });
    const beforeStatus = existing?.status ?? 'NONE';

    const subscription = await prisma.platformSubscription.upsert({
      where: { restaurantSlug: slug },
      update: { status },
      create: { restaurantSlug: slug, status, planName: 'Premium Fine Dining', price: 1499 }
    });

    const { os, browser, device } = parseUserAgent(req.headers['user-agent'] || '');

    await logOwnerAction('RESTAURANT_STATUS_CHANGED', 'restaurant', 'CRITICAL', { slug, newStatus: status }, req, {
      ownerId: req.owner.id,
      sessionId: req.ownerSession.id,
      targetResource: `restaurant:${slug}`,
      beforeValue: { status: beforeStatus },
      afterValue: { status },
      reason: reason || null,
      device, browser, os,
    });

    sendCriticalActionAlert({
      action: `Restaurant ${status === 'SUSPENDED' ? 'Suspended' : 'Activated'}: ${slug}`,
      timestamp: new Date().toISOString(),
      ipAddress: req.ip,
      device, browser, os,
      targetResource: `restaurant:${slug}`,
    }).catch(() => {});

    res.json({ success: true, message: `Restaurant ${slug} set to ${status}`, subscription });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update status' });
  }
});

/**
 * Upgrade / Downgrade Plan or Extend Trial — CRITICAL: requires step-up token
 */
router.put('/:slug/subscription', authenticateOwner, requireStepUpToken, async (req, res) => {
  const { slug } = req.params;
  const { planName, price, trialDaysToAdd, reason } = req.body;

  try {
    const existing = await prisma.platformSubscription.findUnique({ where: { restaurantSlug: slug } });

    let updateData = {};
    if (planName) updateData.planName = planName;
    if (price !== undefined) updateData.price = Number(price);

    if (trialDaysToAdd) {
      const now = new Date();
      updateData.trialEndsAt = new Date(now.getTime() + trialDaysToAdd * 24 * 60 * 60 * 1000);
      updateData.status = 'TRIAL';
    }

    const subscription = await prisma.platformSubscription.upsert({
      where: { restaurantSlug: slug },
      update: updateData,
      create: { restaurantSlug: slug, planName: planName || 'Premium Fine Dining', price: price || 1499, status: 'ACTIVE' }
    });

    const { os, browser, device } = parseUserAgent(req.headers['user-agent'] || '');

    await logOwnerAction('RESTAURANT_SUBSCRIPTION_UPDATED', 'subscription', 'CRITICAL', { slug, updateData }, req, {
      ownerId: req.owner.id,
      sessionId: req.ownerSession.id,
      targetResource: `subscription:${slug}`,
      beforeValue: existing ? { planName: existing.planName, price: existing.price, status: existing.status } : null,
      afterValue: updateData,
      reason: reason || null,
      device, browser, os,
    });

    sendCriticalActionAlert({
      action: `Subscription Updated: ${slug}`,
      timestamp: new Date().toISOString(),
      ipAddress: req.ip,
      device, browser, os,
      targetResource: `subscription:${slug}`,
    }).catch(() => {});

    res.json({ success: true, message: `Subscription updated for ${slug}`, subscription });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update subscription' });
  }
});

/**
 * Permanently Delete Restaurant — CRITICAL: requires step-up token
 */
router.delete('/:slug', authenticateOwner, requireStepUpToken, async (req, res) => {
  const { slug } = req.params;

  try {
    const exists = await prisma.restaurant.findUnique({ where: { slug } });
    if (!exists) return res.status(404).json({ error: 'Restaurant not found' });

    const { os, browser, device } = parseUserAgent(req.headers['user-agent'] || '');

    // Cascade delete in transaction
    await prisma.$transaction([
      prisma.orderItem.deleteMany({ where: { order: { restaurantSlug: slug } } }),
      prisma.delivery.deleteMany({ where: { order: { restaurantSlug: slug } } }),
      prisma.order.deleteMany({ where: { restaurantSlug: slug } }),
      prisma.menuItem.deleteMany({ where: { restaurantSlug: slug } }),
      prisma.table.deleteMany({ where: { restaurantSlug: slug } }),
      prisma.deliveryExecutive.deleteMany({ where: { restaurantSlug: slug } }),
      prisma.user.deleteMany({ where: { restaurantSlug: slug } }),
      prisma.platformSubscription.deleteMany({ where: { restaurantSlug: slug } }),
      prisma.restaurant.delete({ where: { slug } }),
    ]);

    await logOwnerAction('RESTAURANT_PERMANENTLY_DELETED', 'restaurant', 'CRITICAL', { slug }, req, {
      ownerId: req.owner.id,
      sessionId: req.ownerSession.id,
      targetResource: `restaurant:${slug}`,
      beforeValue: { name: exists.name, slug, category: exists.category },
      afterValue: null,
      device, browser, os,
    });

    sendCriticalActionAlert({
      action: `Restaurant PERMANENTLY DELETED: ${slug}`,
      timestamp: new Date().toISOString(),
      ipAddress: req.ip,
      device, browser, os,
      targetResource: `restaurant:${slug}`,
    }).catch(() => {});

    res.json({ success: true, message: `Restaurant ${slug} permanently deleted.` });
  } catch (err) {
    console.error('[DELETE RESTAURANT ERROR]', err);
    res.status(500).json({ error: 'Failed to delete restaurant' });
  }
});

export default router;
