import { Router } from 'express';
import { body } from 'express-validator';
import prisma from '../../db/index.js';
import { authenticateOwner } from '../../middleware/ownerAuth.js';
import { handleValidationErrors } from '../../middleware/validate.js';
import { logOwnerAction } from '../../services/ownerAuditLog.js';
import * as subscriptionService from '../../services/subscriptionService.js';
import * as paymentService from '../../services/paymentService.js';
import { processDailyExpirations, processDailyReminders } from '../../services/subscriptionScheduler.js';
import { ALL_SUBSCRIPTION_STATES, SubscriptionState, TrialType, PlanType, SubscriptionEventType } from '../../lib/subscriptionConstants.js';
import { generateInvoicePdf, generateReceiptPdf } from '../../services/invoiceService.js';

const router = Router();

// ── Overview ──────────────────────────────────────────────────────────────────

router.get('/overview', authenticateOwner, async (req, res) => {
  try {
    const subscriptions = await prisma.subscription.findMany({ include: { plan: true } });
    const invoices = await prisma.invoice.findMany({ orderBy: { createdAt: 'desc' } });

    const totalRevenue = invoices.filter(i => i.status === 'PAID').reduce((sum, i) => sum + i.amount, 0);
    const stats = {
      total: subscriptions.length,
      active: subscriptions.filter(s => s.status === SubscriptionState.ACTIVE).length,
      trial: subscriptions.filter(s => s.trialType !== 'NONE').length,
      restricted: subscriptions.filter(s => s.status === SubscriptionState.RESTRICTED).length,
      expired: subscriptions.filter(s => s.status === SubscriptionState.EXPIRED).length,
      cancelled: subscriptions.filter(s => s.status === SubscriptionState.CANCELLED).length,
      suspended: subscriptions.filter(s => s.status === SubscriptionState.SUSPENDED).length,
      deleted: subscriptions.filter(s => s.status === SubscriptionState.DELETED).length,
      totalRevenue,
      invoicesCount: invoices.length,
      freePlan: subscriptions.filter(s => s.planType === PlanType.FREE).length,
      smartServe: subscriptions.filter(s => s.planType === PlanType.SMARTSERVE).length,
      dinePro: subscriptions.filter(s => s.planType === PlanType.DINEPRO).length,
    };

    res.json({ success: true, stats, subscriptions, recentInvoices: invoices.slice(0, 10) });
  } catch (err) {
    console.error('[OwnerSubs] GET /overview error:', err.message);
    res.status(500).json({ error: 'Failed to fetch subscription overview' });
  }
});

// ── List all subscriptions ────────────────────────────────────────────────────

router.get('/', authenticateOwner, async (req, res) => {
  try {
    const filters = {};
    if (req.query.status) filters.status = req.query.status;
    if (req.query.planType) filters.planType = req.query.planType;
    const subscriptions = await subscriptionService.getAllSubscriptions(filters);
    res.json({ success: true, subscriptions });
  } catch (err) {
    console.error('[OwnerSubs] GET / error:', err.message);
    res.status(500).json({ error: 'Failed to fetch subscriptions' });
  }
});

// ── Get single subscription ──────────────────────────────────────────────────

router.get('/:slug', authenticateOwner, async (req, res) => {
  try {
    const sub = await subscriptionService.getSubscription(req.params.slug);
    if (!sub) return res.status(404).json({ error: 'Subscription not found' });
    res.json({ success: true, subscription: sub });
  } catch (err) {
    console.error('[OwnerSubs] GET /:slug error:', err.message);
    res.status(500).json({ error: 'Failed to fetch subscription' });
  }
});

// ── Update subscription ──────────────────────────────────────────────────────

router.put('/:slug', authenticateOwner, [
  body('planId').optional().isInt({ min: 1 }).withMessage('Invalid plan ID').toInt(),
  body('billingCycle').optional().isIn(['MONTHLY', 'ANNUAL']).withMessage('Invalid billing cycle'),
  body('status').optional().isIn(ALL_SUBSCRIPTION_STATES).withMessage('Invalid status'),
  body('autoRenew').optional().isBoolean().withMessage('autoRenew must be a boolean'),
  body('trialEndsAt').optional({ values: 'null' }).isISO8601().withMessage('Invalid trial end date'),
  body('currentPeriodEnd').optional({ values: 'null' }).isISO8601().withMessage('Invalid period end date'),
  body('scheduledDeletionAt').optional({ values: 'null' }).isISO8601().withMessage('Invalid deletion date'),
  handleValidationErrors,
], async (req, res) => {
  try {
    const sub = await subscriptionService.updateSubscription(req.params.slug, req.body, req.owner?.id);
    await logOwnerAction('SUBSCRIPTION_UPDATED', 'subscriptions', 'INFO', {
      slug: req.params.slug, changes: Object.keys(req.body),
    }, req);
    res.json({ success: true, subscription: sub });
  } catch (err) {
    if (err.message === 'Subscription not found') return res.status(404).json({ error: err.message });
    if (err.message.includes('not found') || err.message.includes('Invalid')) {
      return res.status(400).json({ error: err.message });
    }
    console.error('[OwnerSubs] PUT /:slug error:', err.message);
    res.status(500).json({ error: 'Failed to update subscription' });
  }
});

// ── Upgrade subscription ─────────────────────────────────────────────────────

router.post('/:slug/upgrade', authenticateOwner, [
  body('planId').isInt({ min: 1 }).withMessage('Plan ID is required').toInt(),
  body('billingCycle').optional().isIn(['MONTHLY', 'ANNUAL']).withMessage('Invalid billing cycle'),
  handleValidationErrors,
], async (req, res) => {
  try {
    const sub = await subscriptionService.upgradeSubscription(
      req.params.slug, req.body.planId, req.body.billingCycle, req.owner?.id
    );
    await logOwnerAction('SUBSCRIPTION_UPGRADED', 'subscriptions', 'INFO', {
      slug: req.params.slug, planId: req.body.planId,
    }, req);
    res.json({ success: true, subscription: sub });
  } catch (err) {
    if (err.message === 'Subscription not found') return res.status(404).json({ error: err.message });
    res.status(400).json({ error: err.message });
  }
});

// ── Downgrade subscription ───────────────────────────────────────────────────

router.post('/:slug/downgrade', authenticateOwner, [
  body('planId').isInt({ min: 1 }).withMessage('Plan ID is required').toInt(),
  handleValidationErrors,
], async (req, res) => {
  try {
    const sub = await subscriptionService.downgradeSubscription(req.params.slug, req.body.planId, req.owner?.id);
    await logOwnerAction('SUBSCRIPTION_DOWNGRADED', 'subscriptions', 'INFO', {
      slug: req.params.slug, planId: req.body.planId,
    }, req);
    res.json({ success: true, subscription: sub });
  } catch (err) {
    if (err.message === 'Subscription not found') return res.status(404).json({ error: err.message });
    res.status(400).json({ error: err.message });
  }
});

// ── Extend trial ──────────────────────────────────────────────────────────────

router.post('/:slug/extend-trial', authenticateOwner, [
  body('extraDays').isInt({ min: 1 }).withMessage('Extra days must be a positive integer').toInt(),
  handleValidationErrors,
], async (req, res) => {
  try {
    const sub = await prisma.subscription.findUnique({ where: { restaurantSlug: req.params.slug } });
    if (!sub) return res.status(404).json({ error: 'Subscription not found' });

    const currentTrialEnd = sub.trialEndsAt || new Date();
    const newTrialEnd = new Date(currentTrialEnd.getTime() + req.body.extraDays * 24 * 60 * 60 * 1000);

    const updated = await prisma.subscription.update({
      where: { restaurantSlug: req.params.slug },
      data: {
        trialEndsAt: newTrialEnd,
        currentPeriodEnd: newTrialEnd,
        status: SubscriptionState.ACTIVE,
      },
    });

    await logOwnerAction('TRIAL_EXTENDED', 'subscriptions', 'INFO', {
      slug: req.params.slug, extraDays: req.body.extraDays, newTrialEnd,
    }, req);
    res.json({ success: true, subscription: updated });
  } catch (err) {
    console.error('[OwnerSubs] POST /:slug/extend-trial error:', err.message);
    res.status(500).json({ error: 'Failed to extend trial' });
  }
});

// ── Suspend subscription ─────────────────────────────────────────────────────

router.post('/:slug/suspend', authenticateOwner, async (req, res) => {
  try {
    const sub = await subscriptionService.updateSubscription(req.params.slug, { status: SubscriptionState.SUSPENDED }, req.owner?.id);
    await logOwnerAction('SUBSCRIPTION_SUSPENDED', 'subscriptions', 'WARN', { slug: req.params.slug }, req);
    res.json({ success: true, subscription: sub });
  } catch (err) {
    if (err.message === 'Subscription not found') return res.status(404).json({ error: err.message });
    res.status(500).json({ error: 'Failed to suspend subscription' });
  }
});

// ── Restore subscription ─────────────────────────────────────────────────────

router.post('/:slug/restore', authenticateOwner, async (req, res) => {
  try {
    const sub = await subscriptionService.restoreSubscription(req.params.slug, req.owner?.id);
    await logOwnerAction('SUBSCRIPTION_RESTORED', 'subscriptions', 'INFO', { slug: req.params.slug }, req);
    res.json({ success: true, subscription: sub });
  } catch (err) {
    if (err.message.includes('not found') || err.message.includes('not deleted')) {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Failed to restore subscription' });
  }
});

// ── Enable/disable restriction ───────────────────────────────────────────────

router.post('/:slug/restrict', authenticateOwner, async (req, res) => {
  try {
    const sub = await subscriptionService.enableRestriction(req.params.slug, req.owner?.id);
    await logOwnerAction('RESTRICTION_ENABLED', 'subscriptions', 'WARN', { slug: req.params.slug }, req);
    res.json({ success: true, subscription: sub });
  } catch (err) {
    if (err.message === 'Subscription not found') return res.status(404).json({ error: err.message });
    res.status(500).json({ error: 'Failed to enable restriction' });
  }
});

router.post('/:slug/unrestrict', authenticateOwner, async (req, res) => {
  try {
    const sub = await subscriptionService.disableRestriction(req.params.slug, req.owner?.id);
    await logOwnerAction('RESTRICTION_REMOVED', 'subscriptions', 'INFO', { slug: req.params.slug }, req);
    res.json({ success: true, subscription: sub });
  } catch (err) {
    if (err.message === 'Subscription not found') return res.status(404).json({ error: err.message });
    res.status(500).json({ error: 'Failed to remove restriction' });
  }
});

// ── Cancel scheduled deletion ────────────────────────────────────────────────

router.post('/:slug/cancel-deletion', authenticateOwner, async (req, res) => {
  try {
    const sub = await subscriptionService.cancelDeletion(req.params.slug);
    await logOwnerAction('DELETION_CANCELLED', 'subscriptions', 'INFO', { slug: req.params.slug }, req);
    res.json({ success: true, subscription: sub });
  } catch (err) {
    if (err.message === 'Subscription not found') return res.status(404).json({ error: err.message });
    res.status(500).json({ error: 'Failed to cancel deletion' });
  }
});

// ── Run expiry engine manually ───────────────────────────────────────────────

router.post('/run-expiry', authenticateOwner, async (req, res) => {
  try {
    const results = await processDailyExpirations();
    await logOwnerAction('EXPIRY_ENGINE_RUN', 'subscriptions', 'INFO', results, req);
    res.json({ success: true, results });
  } catch (err) {
    console.error('[OwnerSubs] POST /run-expiry error:', err.message);
    res.status(500).json({ error: 'Failed to run expiry engine' });
  }
});

// ── Run reminders manually ────────────────────────────────────────────────────

router.post('/run-reminders', authenticateOwner, async (req, res) => {
  try {
    const results = await processDailyReminders();
    await logOwnerAction('REMINDER_ENGINE_RUN', 'subscriptions', 'INFO', results, req);
    res.json({ success: true, results });
  } catch (err) {
    console.error('[OwnerSubs] POST /run-reminders error:', err.message);
    res.status(500).json({ error: 'Failed to run reminders' });
  }
});

// ── Update platform settings ─────────────────────────────────────────────────

router.put('/settings', authenticateOwner, [
  body('trialDays').optional().isInt({ min: 1 }).withMessage('Trial days must be a positive integer').toInt(),
  body('freeTrialDays').optional().isInt({ min: 1 }).withMessage('Free trial days must be a positive integer').toInt(),
  body('retentionDays').optional().isInt({ min: 1 }).withMessage('Retention days must be a positive integer').toInt(),
  body('isFreePlanEnabled').optional().isBoolean().withMessage('isFreePlanEnabled must be a boolean'),
  body('isPaidTrialEnabled').optional().isBoolean().withMessage('isPaidTrialEnabled must be a boolean'),
  handleValidationErrors,
], async (req, res) => {
  try {
    const updateData = {};
    const allowed = ['trialDays', 'freeTrialDays', 'retentionDays', 'isFreePlanEnabled', 'isPaidTrialEnabled'];
    for (const field of allowed) {
      if (req.body[field] !== undefined) updateData[field] = req.body[field];
    }

    const settings = await prisma.platformSettings.upsert({
      where: { id: 1 },
      create: { id: 1, ...updateData },
      update: updateData,
    });

    await logOwnerAction('SETTINGS_UPDATED', 'subscriptions', 'INFO', { changes: Object.keys(req.body) }, req);
    res.json({ success: true, settings });
  } catch (err) {
    console.error('[OwnerSubs] PUT /settings error:', err.message);
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

// ── GET platform settings ──────────────────────────────────────────────────

router.get('/settings', authenticateOwner, async (req, res) => {
  try {
    const settings = await subscriptionService.getPlatformSettings();
    res.json({ success: true, settings });
  } catch (err) {
    console.error('[OwnerSubs] GET /settings error:', err.message);
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

// ── Invoice management ───────────────────────────────────────────────────────

router.post('/invoice', authenticateOwner, async (req, res) => {
  const { subscriptionId, restaurantSlug, amount, tax, notes } = req.body;
  if (!subscriptionId || !restaurantSlug || !amount) {
    return res.status(400).json({ error: 'subscriptionId, restaurantSlug, and amount required' });
  }

  try {
    const invoice = await subscriptionService.createInvoice({
      subscriptionId: Number(subscriptionId),
      restaurantSlug,
      amount: Number(amount),
      tax: Number(tax || 0),
      notes,
    });

    await logOwnerAction('MANUAL_INVOICE_GENERATED', 'subscriptions', 'INFO', { invoiceNumber: invoice.invoiceNumber, restaurantSlug, amount }, req);
    res.json({ success: true, invoice });
  } catch (err) {
    console.error('[OwnerSubs] POST /invoice error:', err.message);
    res.status(500).json({ error: 'Failed to create invoice' });
  }
});

// ── Payments history for a restaurant ────────────────────────────────────────

router.get('/:slug/payments', authenticateOwner, async (req, res) => {
  try {
    const payments = await paymentService.reconcilePaymentHistory(req.params.slug);
    res.json({ success: true, payments });
  } catch (err) {
    console.error('[OwnerSubs] GET /:slug/payments error:', err.message);
    res.status(500).json({ error: 'Failed to fetch payments' });
  }
});

// ── Reminder history for a restaurant ────────────────────────────────────────

router.get('/:slug/reminders', authenticateOwner, async (req, res) => {
  try {
    const reminders = await subscriptionService.getReminderHistory(req.params.slug);
    res.json({ success: true, reminders });
  } catch (err) {
    console.error('[OwnerSubs] GET /:slug/reminders error:', err.message);
    res.status(500).json({ error: 'Failed to fetch reminders' });
  }
});

// ── Subscription timeline for a restaurant ──────────────────────────────────

router.get('/:slug/timeline', authenticateOwner, async (req, res) => {
  try {
    const sub = await subscriptionService.getSubscription(req.params.slug);
    if (!sub) return res.status(404).json({ error: 'Subscription not found' });

    const events = await subscriptionService.getSubscriptionHistory(req.params.slug);

    const timeline = {
      createdAt: sub.createdAt,
      status: sub.status,
      planType: sub.planType,
      trialType: sub.trialType,
      trialEndsAt: sub.trialEndsAt,
      currentPeriodStart: sub.currentPeriodStart,
      currentPeriodEnd: sub.currentPeriodEnd,
      canceledAt: sub.canceledAt,
      restrictedAt: sub.restrictedAt,
      scheduledDeletionAt: sub.scheduledDeletionAt,
      deletedAt: sub.deletedAt,
      restoredAt: sub.restoredAt,
      upgradeHistory: (() => {
        try { return JSON.parse(sub.upgradeHistory || '[]'); } catch { return []; }
      })(),
      previousPlans: (() => {
        try { return JSON.parse(sub.previousPlans || '[]'); } catch { return []; }
      })(),
      events,
    };

    await logOwnerAction('TIMELINE_VIEWED', 'subscriptions', 'INFO', { slug: req.params.slug }, req);
    res.json({ success: true, timeline });
  } catch (err) {
    console.error('[OwnerSubs] GET /:slug/timeline error:', err.message);
    res.status(500).json({ error: 'Failed to fetch subscription timeline' });
  }
});

// ── Delete restaurant (soft) ───────────────────────────────────────────────

router.post('/:slug/delete', authenticateOwner, async (req, res) => {
  try {
    const sub = await subscriptionService.softDeleteSubscription(req.params.slug);
    await logOwnerAction('SUBSCRIPTION_DELETED', 'subscriptions', 'WARN', { slug: req.params.slug }, req);
    res.json({ success: true, subscription: sub });
  } catch (err) {
    if (err.message === 'Subscription not found') return res.status(404).json({ error: err.message });
    res.status(500).json({ error: 'Failed to delete subscription' });
  }
});

// ── Chef Dashboard: Full subscription detail ───────────────────────────────

router.get('/:slug/full-detail', authenticateOwner, async (req, res) => {
  try {
    const sub = await prisma.subscription.findUnique({
      where: { restaurantSlug: req.params.slug },
      include: {
        plan: true,
        payments: { orderBy: { createdAt: 'desc' } },
        invoices: { orderBy: { createdAt: 'desc' } },
        events: { orderBy: { createdAt: 'desc' }, take: 50 },
        reminders: { orderBy: { sentAt: 'desc' }, take: 10 },
        fingerprint: true,
      },
    });
    if (!sub) return res.status(404).json({ error: 'Subscription not found' });

    const restaurant = await prisma.restaurant.findUnique({
      where: { slug: req.params.slug },
      select: { name: true, email: true, phone: true, isActive: true, createdAt: true },
    });

    const overview = {
      restaurant,
      subscription: {
        ...sub,
        features: sub.plan ? (() => { try { return JSON.parse(sub.plan.features || '[]'); } catch { return []; } })() : [],
        upgradeHistory: (() => { try { return JSON.parse(sub.upgradeHistory || '[]'); } catch { return []; } })(),
        previousPlans: (() => { try { return JSON.parse(sub.previousPlans || '[]'); } catch { return []; } })(),
      },
    };

    await logOwnerAction('FULL_DETAIL_VIEWED', 'subscriptions', 'INFO', { slug: req.params.slug }, req);
    res.json({ success: true, data: overview });
  } catch (err) {
    console.error('[OwnerSubs] GET /:slug/full-detail error:', err.message);
    res.status(500).json({ error: 'Failed to fetch subscription detail' });
  }
});

// ── Chef Dashboard: Invoice PDF ────────────────────────────────────────────

router.get('/:slug/invoices/:invoiceId/pdf', authenticateOwner, async (req, res) => {
  try {
    const pdf = await generateReceiptPdf(req.params.invoiceId);
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${disposition}; filename="receipt-${req.params.invoiceId}.pdf"`);
    res.setHeader('Content-Length', pdf.length);
    res.send(pdf);
  } catch (err) {
    console.error('[OwnerSubs] GET /:slug/invoices/:id/pdf error:', err.message);
    res.status(404).json({ error: 'Invoice not found' });
  }
});

// ── Chef Dashboard: Event search ───────────────────────────────────────────

router.get('/:slug/events', authenticateOwner, async (req, res) => {
  try {
    const sub = await prisma.subscription.findUnique({ where: { restaurantSlug: req.params.slug }, select: { id: true } });
    if (!sub) return res.status(404).json({ error: 'Subscription not found' });

    const where = { subscriptionId: sub.id };
    if (req.query.eventType) where.eventType = req.query.eventType;
    if (req.query.from) where.createdAt = { ...(where.createdAt || {}), gte: new Date(req.query.from) };
    if (req.query.to) where.createdAt = { ...(where.createdAt || {}), lte: new Date(req.query.to) };

    const events = await prisma.subscriptionEvent.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    res.json({ success: true, events });
  } catch (err) {
    console.error('[OwnerSubs] GET /:slug/events error:', err.message);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

// ── Chef Dashboard: Platform health ───────────────────────────────────────

router.get('/health/overview', authenticateOwner, async (req, res) => {
  try {
    const subscriptions = await prisma.subscription.findMany({ include: { plan: true } });
    const invoices = await prisma.invoice.findMany();
    const payments = await prisma.paymentTransaction.findMany();
    const events = await prisma.webhookEvent.findMany({ orderBy: { createdAt: 'desc' }, take: 50 });

    const totalRevenue = invoices.filter(i => i.status === 'PAID').reduce((sum, i) => sum + i.total, 0);
    const paymentSuccess = payments.filter(p => p.paymentState === 'CAPTURED').length;
    const paymentFailed = payments.filter(p => p.paymentState === 'FAILED').length;

    const stateBreakdown = {};
    for (const s of Object.values(SubscriptionState)) {
      stateBreakdown[s] = subscriptions.filter(sub => (sub.subscriptionState || sub.status) === s).length;
    }

    res.json({
      success: true,
      stats: {
        totalSubscriptions: subscriptions.length,
        stateBreakdown,
        totalRevenue,
        totalInvoices: invoices.length,
        paidInvoices: invoices.filter(i => i.status === 'PAID').length,
        totalPayments: payments.length,
        paymentSuccess,
        paymentFailed,
        recentWebhooks: events.slice(0, 20),
        gracePeriodSubs: subscriptions.filter(s => s.subscriptionState === SubscriptionState.GRACE).length,
        graceEndedSubs: subscriptions.filter(s => s.graceEndsAt && new Date(s.graceEndsAt) <= new Date()).length,
      },
    });
  } catch (err) {
    console.error('[OwnerSubs] GET /health/overview error:', err.message);
    res.status(500).json({ error: 'Failed to fetch health overview' });
  }
});

export default router;
