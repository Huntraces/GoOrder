import { Router } from 'express';
import { body, param } from 'express-validator';
import prisma from '../../db/index.js';
import { authenticateOwner } from '../../middleware/ownerAuth.js';
import { handleValidationErrors } from '../../middleware/validate.js';
import * as subscriptionService from '../../services/subscriptionService.js';

const router = Router();

function parseFeatures(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  try { return JSON.parse(value); } catch { return []; }
}

// ── Plans CRUD ─────────────────────────────────────────────────────────────────

router.get('/', authenticateOwner, async (req, res) => {
  try {
    const plans = await subscriptionService.getPlans(true);
    res.json({ success: true, plans });
  } catch (err) {
    console.error('[OwnerPlans] GET / error:', err.message);
    res.status(500).json({ error: 'Failed to fetch plans' });
  }
});

router.get('/:id', authenticateOwner, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid plan ID' });

    const plan = await subscriptionService.getPlanById(id);
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    res.json({ success: true, plan });
  } catch (err) {
    console.error('[OwnerPlans] GET /:id error:', err.message);
    res.status(500).json({ error: 'Failed to fetch plan' });
  }
});

router.post('/', authenticateOwner, [
  body('key').trim().notEmpty().withMessage('Plan key is required')
    .isLength({ max: 50 }).withMessage('Plan key must not exceed 50 characters')
    .matches(/^[a-z0-9-]+$/).withMessage('Plan key must contain only lowercase letters, numbers, and hyphens'),
  body('name').trim().notEmpty().withMessage('Plan name is required')
    .isLength({ max: 100 }).withMessage('Plan name must not exceed 100 characters'),
  body('description').optional().trim().isLength({ max: 500 }),
  body('priceMonthly').notEmpty().withMessage('Monthly price is required')
    .isFloat({ min: 0 }).withMessage('Monthly price must be a non-negative number'),
  body('priceAnnual').notEmpty().withMessage('Annual price is required')
    .isFloat({ min: 0 }).withMessage('Annual price must be a non-negative number'),
  body('features').optional().isArray().withMessage('Features must be an array'),
  body('sortOrder').optional().isInt({ min: 0 }).withMessage('Sort order must be a non-negative integer'),
  handleValidationErrors,
], async (req, res) => {
  try {
    const existing = await subscriptionService.getPlanByKey(req.body.key);
    if (existing) return res.status(409).json({ error: 'Plan with this key already exists' });

    const plan = await subscriptionService.createPlan({
      ...req.body,
      features: parseFeatures(req.body.features),
    }, req.owner?.id);

    res.status(201).json({ success: true, plan });
  } catch (err) {
    console.error('[OwnerPlans] POST / error:', err.message);
    res.status(500).json({ error: 'Failed to create plan' });
  }
});

router.put('/:id', authenticateOwner, [
  param('id').isInt({ min: 1 }).withMessage('Invalid plan ID').toInt(),
  body('name').optional().trim().isLength({ max: 100 }).withMessage('Plan name must not exceed 100 characters'),
  body('description').optional({ values: 'null' }).trim().isLength({ max: 500 }),
  body('priceMonthly').optional().isFloat({ min: 0 }).withMessage('Monthly price must be a non-negative number'),
  body('priceAnnual').optional().isFloat({ min: 0 }).withMessage('Annual price must be a non-negative number'),
  body('features').optional().isArray().withMessage('Features must be an array'),
  body('sortOrder').optional().isInt({ min: 0 }).withMessage('Sort order must be a non-negative integer'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
  handleValidationErrors,
], async (req, res) => {
  try {
    const plan = await subscriptionService.updatePlan(req.params.id, {
      ...req.body,
      features: req.body.features ? parseFeatures(req.body.features) : undefined,
    }, req.owner?.id);

    res.json({ success: true, plan });
  } catch (err) {
    if (err.message === 'Plan not found') return res.status(404).json({ error: err.message });
    console.error('[OwnerPlans] PUT /:id error:', err.message);
    res.status(500).json({ error: 'Failed to update plan' });
  }
});

router.delete('/:id', authenticateOwner, [
  param('id').isInt({ min: 1 }).withMessage('Invalid plan ID').toInt(),
  handleValidationErrors,
], async (req, res) => {
  try {
    const plan = await subscriptionService.deactivatePlan(req.params.id, req.owner?.id);
    res.json({ success: true, message: 'Plan deactivated', plan });
  } catch (err) {
    if (err.message === 'Plan not found') return res.status(404).json({ error: err.message });
    if (err.message.includes('active subscriptions')) return res.status(400).json({ error: err.message });
    console.error('[OwnerPlans] DELETE /:id error:', err.message);
    res.status(500).json({ error: 'Failed to deactivate plan' });
  }
});

// ── Subscription management ────────────────────────────────────────────────────

router.get('/subscriptions', authenticateOwner, async (req, res) => {
  try {
    const subscriptions = await prisma.subscription.findMany({
      include: { plan: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, subscriptions });
  } catch (err) {
    console.error('[OwnerPlans] GET /subscriptions error:', err.message);
    res.status(500).json({ error: 'Failed to fetch subscriptions' });
  }
});

router.get('/subscriptions/:slug', authenticateOwner, async (req, res) => {
  try {
    const sub = await subscriptionService.getSubscription(req.params.slug);
    if (!sub) return res.status(404).json({ error: 'Subscription not found' });
    res.json({ success: true, subscription: sub });
  } catch (err) {
    console.error('[OwnerPlans] GET /subscriptions/:slug error:', err.message);
    res.status(500).json({ error: 'Failed to fetch subscription' });
  }
});

router.put('/subscriptions/:slug', authenticateOwner, [
  body('planId').optional().isInt({ min: 1 }).withMessage('Invalid plan ID').toInt(),
  body('billingCycle').optional().isIn(['MONTHLY', 'ANNUAL']).withMessage('Billing cycle must be MONTHLY or ANNUAL'),
  body('status').optional().isIn(['ACTIVE', 'PAST_DUE', 'CANCELED', 'EXPIRED', 'PENDING']).withMessage('Invalid status'),
  body('autoRenew').optional().isBoolean().withMessage('autoRenew must be a boolean'),
  body('trialEndsAt').optional({ values: 'null' }).isISO8601().withMessage('Invalid trial end date'),
  body('currentPeriodEnd').optional({ values: 'null' }).isISO8601().withMessage('Invalid period end date'),
  handleValidationErrors,
], async (req, res) => {
  try {
    const sub = await subscriptionService.updateSubscription(req.params.slug, req.body, req.owner?.id);
    res.json({ success: true, subscription: sub });
  } catch (err) {
    if (err.message === 'Subscription not found') return res.status(404).json({ error: err.message });
    if (err.message.includes('not found') || err.message.includes('Invalid')) {
      return res.status(400).json({ error: err.message });
    }
    console.error('[OwnerPlans] PUT /subscriptions/:slug error:', err.message);
    res.status(500).json({ error: 'Failed to update subscription' });
  }
});

export default router;
