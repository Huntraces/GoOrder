import prisma from '../db/index.js';
import { SubscriptionState, canPerformAction } from '../lib/subscriptionConstants.js';

export async function attachSubscription(req, res, next) {
  try {
    const slug = req.user?.rsl || req.params?.slug || req.body?.restaurantSlug;
    if (!slug) return next();

    const sub = await prisma.subscription.findUnique({
      where: { restaurantSlug: slug },
      include: { plan: true },
    });

    req.subscription = sub || null;
    next();
  } catch (err) {
    console.error('[SubscriptionMiddleware] attachSubscription error:', err.message);
    next();
  }
}

export async function requireActiveSubscription(req, res, next) {
  try {
    const slug = req.user?.rsl;
    if (!slug) return res.status(401).json({ error: 'Authentication required' });

    const sub = await prisma.subscription.findUnique({ where: { restaurantSlug: slug } });
    if (!sub) return res.status(404).json({ error: 'No subscription found' });

    if (sub.status !== SubscriptionState.ACTIVE && sub.status !== SubscriptionState.TRIAL) {
      const messages = {
        [SubscriptionState.CANCELLED]: 'Your subscription has been cancelled',
        [SubscriptionState.EXPIRED]: 'Your subscription has expired',
        [SubscriptionState.PAST_DUE]: 'Your subscription payment is past due',
        [SubscriptionState.PENDING]: 'Your subscription is pending activation',
        [SubscriptionState.RESTRICTED]: 'Your subscription is restricted',
        [SubscriptionState.SUSPENDED]: 'Your subscription has been suspended',
        [SubscriptionState.DELETED]: 'This account has been deleted',
      };
      return res.status(403).json({
        error: messages[sub.status] || 'Your subscription is not active',
        subscriptionStatus: sub.status,
      });
    }

    req.subscription = sub;
    next();
  } catch (err) {
    console.error('[SubscriptionMiddleware] requireActiveSubscription error:', err.message);
    res.status(500).json({ error: 'Failed to verify subscription status' });
  }
}

export async function requireNonRestricted(req, res, next) {
  try {
    const slug = req.user?.rsl || req.body?.restaurantSlug || req.params?.slug;
    if (!slug) return res.status(401).json({ error: 'Authentication required' });

    const sub = await prisma.subscription.findUnique({ where: { restaurantSlug: slug } });
    if (!sub) return res.status(404).json({ error: 'No subscription found' });

    if (sub.status === SubscriptionState.RESTRICTED || sub.status === SubscriptionState.PAST_DUE) {
      return res.status(403).json({
        error: 'This action is not available while your subscription is restricted',
        subscriptionStatus: sub.status,
      });
    }

    req.subscription = sub;
    next();
  } catch (err) {
    console.error('[SubscriptionMiddleware] requireNonRestricted error:', err.message);
    res.status(500).json({ error: 'Failed to verify subscription status' });
  }
}

export async function requireNonRestrictedBody(req, res, next) {
  try {
    const slug = req.body?.restaurantSlug;
    if (!slug) return next();

    const sub = await prisma.subscription.findUnique({ where: { restaurantSlug: slug } });
    if (!sub) return next();

    if (sub.status === SubscriptionState.RESTRICTED || sub.status === SubscriptionState.PAST_DUE) {
      return res.status(403).json({
        error: 'This restaurant is currently restricted from accepting orders',
        subscriptionStatus: sub.status,
        code: 'SUBSCRIPTION_RESTRICTED',
      });
    }

    req.subscription = sub;
    next();
  } catch (err) {
    console.error('[SubscriptionMiddleware] requireNonRestrictedBody error:', err.message);
    next();
  }
}

export function requireFeature(featureKey) {
  return async (req, res, next) => {
    try {
      const slug = req.user?.rsl;
      if (!slug) return res.status(401).json({ error: 'Authentication required' });

      const sub = await prisma.subscription.findUnique({
        where: { restaurantSlug: slug },
        include: { plan: true },
      });

      if (!sub || ![SubscriptionState.ACTIVE, SubscriptionState.TRIAL].includes(sub.status)) {
        return res.status(403).json({ error: 'Active subscription required for this feature' });
      }

      let features = [];
      try { features = JSON.parse(sub.plan.features); } catch { features = []; }

      if (!features.includes(featureKey)) {
        return res.status(403).json({
          error: `Your current plan does not include: ${featureKey}`,
          requiredFeature: featureKey,
        });
      }

      req.subscription = sub;
      next();
    } catch (err) {
      console.error('[SubscriptionMiddleware] requireFeature error:', err.message);
      res.status(500).json({ error: 'Failed to verify feature access' });
    }
  };
}
