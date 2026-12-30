import { Router } from 'express';
import prisma from '../../db/index.js';
import { authenticateOwner } from '../../middleware/ownerAuth.js';

const router = Router();

router.get('/', authenticateOwner, async (req, res) => {
  try {
    const totalRestaurants = await prisma.restaurant.count();
    const totalUsers = await prisma.user.count();
    const totalOrders = await prisma.order.count();
    const totalMenuItems = await prisma.menuItem.count();

    const orders = await prisma.order.findMany({
      select: { total: true, status: true, createdAt: true }
    });

    const totalRevenue = orders.reduce((sum, o) => sum + (o.total || 0), 0);
    const completedOrders = orders.filter(o => o.status === 'DELIVERED' || o.status === 'COMPLETED').length;

    const subscriptions = await prisma.platformSubscription.findMany();
    const activeSubscriptions = subscriptions.filter(s => s.status === 'ACTIVE').length;
    const mrr = subscriptions
      .filter(s => s.status === 'ACTIVE')
      .reduce((sum, s) => sum + (s.billingCycle === 'yearly' ? s.price / 12 : s.price), 0);

    // Recent 10 restaurants
    const recentRestaurants = await prisma.restaurant.findMany({
      take: 6,
      orderBy: { createdAt: 'desc' },
      select: { slug: true, name: true, category: true, createdAt: true }
    });

    // Subscriptions distribution
    const plansDistribution = {
      'Premium Fine Dining': subscriptions.filter(s => s.planName.includes('Fine Dining') || !s.planName).length || totalRestaurants,
      'Express Cafe': subscriptions.filter(s => s.planName.includes('Cafe')).length,
      'Multi-Chain Enterprise': subscriptions.filter(s => s.planName.includes('Enterprise')).length,
    };

    res.json({
      success: true,
      stats: {
        totalRestaurants,
        totalUsers,
        totalOrders,
        completedOrders,
        totalMenuItems,
        totalRevenue: Math.round(totalRevenue),
        mrr: Math.round(mrr),
        arr: Math.round(mrr * 12),
        activeSubscriptions,
      },
      plansDistribution,
      recentRestaurants,
    });
  } catch (err) {
    console.error('[OWNER ANALYTICS ERROR]', err);
    res.status(500).json({ error: 'Failed to fetch platform analytics' });
  }
});

export default router;
