import { Router } from 'express';
import { body } from 'express-validator';
import prisma from '../db/index.js';
import { authenticate } from '../middleware/auth.js';
import { handleValidationErrors } from '../middleware/validate.js';
import { apiLimiter } from '../middleware/security.js';
import { requireActiveSubscription } from '../middleware/subscriptionMiddleware.js';
import * as subscriptionService from '../services/subscriptionService.js';
import * as paymentService from '../services/paymentService.js';
import { generateInvoicePdf, generateReceiptPdf } from '../services/invoiceService.js';
import { TrialType, ALL_BILLING_CYCLES, SubscriptionState, SubscriptionEventType } from '../lib/subscriptionConstants.js';
import { assertValidTransition } from '../lib/stateMachine.js';

const router = Router();

// ── Plans (public) ─────────────────────────────────────────────────────────────

router.get('/plans', async (req, res) => {
  try {
    const includeInactive = req.query.includeInactive === 'true' && req.user?.rol === 'platform_owner';
    const plans = await subscriptionService.getPlans(includeInactive);
    res.json({ success: true, plans });
  } catch (err) {
    console.error('[Subscription] GET /plans error:', err.message);
    res.status(500).json({ error: 'Failed to fetch plans' });
  }
});

router.get('/plans/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid plan ID' });

    const plan = await subscriptionService.getPlanById(id);
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    res.json({ success: true, plan });
  } catch (err) {
    console.error('[Subscription] GET /plans/:id error:', err.message);
    res.status(500).json({ error: 'Failed to fetch plan' });
  }
});

// ── Subscription status check (used by admin dashboard) ─────────────────────

router.get('/status', authenticate, async (req, res) => {
  try {
    const slug = req.user.rsl;
    if (!slug) return res.json({ success: true, status: null, isRestricted: false });

    const sub = await subscriptionService.getSubscription(slug);
    if (!sub) return res.json({ success: true, status: null, isRestricted: false });

    const isRestricted = sub.status === SubscriptionState.RESTRICTED || sub.status === SubscriptionState.PAST_DUE;
    const isExpired = sub.status === SubscriptionState.EXPIRED;
    const isCancelled = sub.status === SubscriptionState.CANCELLED;
    const isDeleted = sub.status === SubscriptionState.DELETED;
    const isGrace = sub.subscriptionState === SubscriptionState.GRACE || sub.status === SubscriptionState.GRACE;

    res.json({
      success: true,
      status: sub.status,
      planType: sub.planType,
      trialType: sub.trialType,
      isRestricted,
      isExpired,
      isCancelled,
      isDeleted,
      currentPeriodEnd: sub.currentPeriodEnd,
      trialEndsAt: sub.trialEndsAt,
      restrictedAt: sub.restrictedAt,
      deletedAt: sub.deletedAt,
      scheduledDeletionAt: sub.scheduledDeletionAt,
      graceEndsAt: sub.graceEndsAt,
      subscriptionState: sub.subscriptionState,
      isGrace,
      allowedActions: {
        canAcceptOrders: !isRestricted && !isGrace && !isExpired && !isDeleted && !isCancelled,
        canProcessKot: !isRestricted && !isExpired && !isDeleted && !isCancelled,
        canCustomerOrder: !isRestricted && !isExpired && !isDeleted && !isCancelled,
        canAccessDashboard: true,
        canViewReports: true,
        canViewBilling: true,
        canManageMenu: !isDeleted,
        canManageStaff: !isDeleted,
      },
    });
  } catch (err) {
    console.error('[Subscription] GET /status error:', err.message);
    res.status(500).json({ error: 'Failed to fetch subscription status' });
  }
});

// ── My Subscription ────────────────────────────────────────────────────────────

router.get('/me', authenticate, async (req, res) => {
  try {
    const slug = req.user.rsl;
    if (!slug) return res.status(400).json({ error: 'No restaurant associated with this account' });

    const sub = await subscriptionService.getSubscription(slug);
    if (!sub) return res.json({ success: true, subscription: null });

    res.json({ success: true, subscription: sub });
  } catch (err) {
    console.error('[Subscription] GET /me error:', err.message);
    res.status(500).json({ error: 'Failed to fetch subscription' });
  }
});

router.put('/me', authenticate, [
  body('planId').optional().isInt({ min: 1 }).withMessage('Invalid plan ID').toInt(),
  body('billingCycle').optional().isIn(['MONTHLY', 'ANNUAL']).withMessage('Billing cycle must be MONTHLY or ANNUAL'),
  body('autoRenew').optional().isBoolean().withMessage('autoRenew must be a boolean'),
  handleValidationErrors,
], async (req, res) => {
  try {
    const slug = req.user.rsl;
    if (!slug) return res.status(400).json({ error: 'No restaurant associated with this account' });

    const sub = await subscriptionService.updateSubscription(slug, req.body, req.user.sub);
    res.json({ success: true, subscription: sub });
  } catch (err) {
    if (err.message.includes('not found') || err.message.includes('Invalid')) {
      return res.status(400).json({ error: err.message });
    }
    console.error('[Subscription] PUT /me error:', err.message);
    res.status(500).json({ error: 'Failed to update subscription' });
  }
});

router.post('/me/cancel', authenticate, [
  body('reason').optional().trim().isLength({ max: 500 }),
  handleValidationErrors,
], async (req, res) => {
  try {
    const slug = req.user.rsl;
    if (!slug) return res.status(400).json({ error: 'No restaurant associated with this account' });

    const sub = await subscriptionService.getSubscription(slug);
    if (!sub) return res.status(404).json({ error: 'Subscription not found' });

    assertValidTransition(sub.subscriptionState || sub.status, SubscriptionState.CANCELLED);

    const updated = await subscriptionService.cancelSubscription(slug, req.body.reason, req.user.sub);
    res.json({ success: true, subscription: updated });
  } catch (err) {
    if (err.message.includes('not found') || err.message.includes('already cancelled') || err.message.includes('Invalid transition')) {
      return res.status(400).json({ error: err.message });
    }
    console.error('[Subscription] POST /me/cancel error:', err.message);
    res.status(500).json({ error: 'Failed to cancel subscription' });
  }
});

router.post('/me/reactivate', authenticate, async (req, res) => {
  try {
    const slug = req.user.rsl;
    if (!slug) return res.status(400).json({ error: 'No restaurant associated with this account' });

    const sub = await subscriptionService.getSubscription(slug);
    if (!sub) return res.status(404).json({ error: 'No subscription found' });
    if (sub.status === SubscriptionState.ACTIVE) return res.status(400).json({ error: 'Subscription is already active' });
    if (sub.status === SubscriptionState.DELETED) return res.status(400).json({ error: 'Deleted subscription cannot be reactivated' });

    const updated = await subscriptionService.updateSubscription(slug, { status: SubscriptionState.ACTIVE }, req.user.sub);
    res.json({ success: true, subscription: updated });
  } catch (err) {
    console.error('[Subscription] POST /me/reactivate error:', err.message);
    res.status(500).json({ error: 'Failed to reactivate subscription' });
  }
});

// ── Features ───────────────────────────────────────────────────────────────────

router.get('/me/features', authenticate, async (req, res) => {
  try {
    const slug = req.user.rsl;
    if (!slug) return res.status(400).json({ error: 'No restaurant associated with this account' });

    const features = await subscriptionService.getSubscriptionFeatures(slug);
    res.json({ success: true, features });
  } catch (err) {
    console.error('[Subscription] GET /me/features error:', err.message);
    res.status(500).json({ error: 'Failed to fetch features' });
  }
});

// ── Invoices ───────────────────────────────────────────────────────────────────

router.get('/me/invoices', authenticate, async (req, res) => {
  try {
    const slug = req.user.rsl;
    if (!slug) return res.status(400).json({ error: 'No restaurant associated with this account' });

    const statusFilter = req.query.status;
    const invoices = await subscriptionService.getInvoices(slug, statusFilter);
    res.json({ success: true, invoices });
  } catch (err) {
    console.error('[Subscription] GET /me/invoices error:', err.message);
    res.status(500).json({ error: 'Failed to fetch invoices' });
  }
});

router.get('/me/invoices/:invoiceId/pdf', authenticate, async (req, res) => {
  try {
    const slug = req.user.rsl;
    if (!slug) return res.status(400).json({ error: 'No restaurant associated with this account' });

    const { invoiceId } = req.params;
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { subscription: true },
    });
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
    if (invoice.restaurantSlug !== slug) return res.status(403).json({ error: 'Access denied' });

    const pdf = await generateReceiptPdf(invoiceId);
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${disposition}; filename="receipt-${invoice.invoiceNumber}.pdf"`);
    res.setHeader('Content-Length', pdf.length);
    res.send(pdf);
  } catch (err) {
    console.error('[Subscription] GET /me/invoices/:id/pdf error:', err.message);
    res.status(500).json({ error: 'Failed to generate invoice' });
  }
});

// ── Payments ───────────────────────────────────────────────────────────────────

router.get('/me/payments', authenticate, async (req, res) => {
  try {
    const slug = req.user.rsl;
    if (!slug) return res.status(400).json({ error: 'No restaurant associated with this account' });

    const payments = await paymentService.reconcilePaymentHistory(slug);
    res.json({ success: true, payments });
  } catch (err) {
    console.error('[Subscription] GET /me/payments error:', err.message);
    res.status(500).json({ error: 'Failed to fetch payment history' });
  }
});

// ── Reminders ─────────────────────────────────────────────────────────────────

router.get('/me/reminders', authenticate, async (req, res) => {
  try {
    const slug = req.user.rsl;
    if (!slug) return res.status(400).json({ error: 'No restaurant associated with this account' });

    const reminders = await subscriptionService.getReminderHistory(slug);
    res.json({ success: true, reminders });
  } catch (err) {
    console.error('[Subscription] GET /me/reminders error:', err.message);
    res.status(500).json({ error: 'Failed to fetch reminders' });
  }
});

// ── History ────────────────────────────────────────────────────────────────────

router.get('/me/history', authenticate, async (req, res) => {
  try {
    const slug = req.user.rsl;
    if (!slug) return res.status(400).json({ error: 'No restaurant associated with this account' });

    const history = await subscriptionService.getSubscriptionHistory(slug);
    res.json({ success: true, history });
  } catch (err) {
    console.error('[Subscription] GET /me/history error:', err.message);
    res.status(500).json({ error: 'Failed to fetch subscription history' });
  }
});

// ── Restriction info ─────────────────────────────────────────────────────────

router.get('/me/restriction', authenticate, async (req, res) => {
  try {
    const slug = req.user.rsl;
    if (!slug) return res.status(400).json({ error: 'No restaurant associated with this account' });

    const isRestricted = await subscriptionService.isRestricted(slug);
    res.json({ success: true, isRestricted });
  } catch (err) {
    console.error('[Subscription] GET /me/restriction error:', err.message);
    res.status(500).json({ error: 'Failed to check restriction status' });
  }
});

// ── Upgrade subscription from user side ─────────────────────────────────────

router.post('/me/upgrade', authenticate, [
  body('planId').isInt({ min: 1 }).withMessage('Plan ID is required').toInt(),
  body('billingCycle').optional().isIn(['MONTHLY', 'ANNUAL']).withMessage('Invalid billing cycle'),
  handleValidationErrors,
], async (req, res) => {
  try {
    const slug = req.user.rsl;
    if (!slug) return res.status(400).json({ error: 'No restaurant associated with this account' });

    const sub = await subscriptionService.getSubscription(slug);
    if (!sub) return res.status(404).json({ error: 'Subscription not found' });

    assertValidTransition(sub.subscriptionState || sub.status, SubscriptionState.ACTIVE);

    const updated = await subscriptionService.upgradeSubscription(
      slug, req.body.planId, req.body.billingCycle, req.user.sub
    );
    res.json({ success: true, subscription: updated });
  } catch (err) {
    if (err.message.includes('not found') || err.message.includes('Invalid') || err.message.includes('Invalid transition')) {
      console.error('[Subscription] POST /me/upgrade validation error:', err.message);
      return res.status(400).json({ error: err.message });
    }
    console.error('[Subscription] POST /me/upgrade error:', err.message);
    res.status(500).json({ error: 'Failed to upgrade subscription' });
  }
});

// ── Downgrade subscription from user side ───────────────────────────────────

router.post('/me/downgrade', authenticate, [
  body('planId').isInt({ min: 1 }).withMessage('Plan ID is required').toInt(),
  handleValidationErrors,
], async (req, res) => {
  try {
    const slug = req.user.rsl;
    if (!slug) return res.status(400).json({ error: 'No restaurant associated with this account' });

    const sub = await subscriptionService.getSubscription(slug);
    if (!sub) return res.status(404).json({ error: 'Subscription not found' });

    assertValidTransition(sub.subscriptionState || sub.status, SubscriptionState.ACTIVE);

    const updated = await subscriptionService.downgradeSubscription(slug, req.body.planId, req.user.sub);
    res.json({ success: true, subscription: updated });
  } catch (err) {
    if (err.message.includes('not found') || err.message.includes('Invalid') || err.message.includes('Invalid transition')) {
      return res.status(400).json({ error: err.message });
    }
    console.error('[Subscription] POST /me/downgrade error:', err.message);
    res.status(500).json({ error: 'Failed to downgrade subscription' });
  }
});

// ── Pending downgrade (schedule downgrade at next billing) ─────────────────

router.post('/me/downgrade/schedule', authenticate, [
  body('planId').isInt({ min: 1 }).withMessage('Plan ID is required').toInt(),
  handleValidationErrors,
], async (req, res) => {
  try {
    const slug = req.user.rsl;
    if (!slug) return res.status(400).json({ error: 'No restaurant associated with this account' });

    const sub = await subscriptionService.getSubscription(slug);
    if (!sub) return res.status(404).json({ error: 'Subscription not found' });

    const plan = await subscriptionService.getPlanById(req.body.planId);
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    const updated = await prisma.subscription.update({
      where: { restaurantSlug: slug },
      data: {
        pendingDowngradePlanId: req.body.planId,
        pendingDowngradeAt: sub.currentPeriodEnd,
      },
    });

    await subscriptionService.logSubscriptionEvent(updated.id, SubscriptionEventType.DOWNGRADE_SCHEDULED,
      `Downgrade scheduled to ${plan.name} at ${sub.currentPeriodEnd?.toISOString()}`);

    res.json({ success: true, subscription: updated });
  } catch (err) {
    console.error('[Subscription] POST /me/downgrade/schedule error:', err.message);
    res.status(500).json({ error: 'Failed to schedule downgrade' });
  }
});

router.delete('/me/downgrade/schedule', authenticate, async (req, res) => {
  try {
    const slug = req.user.rsl;
    if (!slug) return res.status(400).json({ error: 'No restaurant associated with this account' });

    const updated = await prisma.subscription.update({
      where: { restaurantSlug: slug },
      data: {
        pendingDowngradePlanId: null,
        pendingDowngradeAt: null,
      },
    });

    res.json({ success: true, subscription: updated });
  } catch (err) {
    console.error('[Subscription] DELETE /me/downgrade/schedule error:', err.message);
    res.status(500).json({ error: 'Failed to cancel scheduled downgrade' });
  }
});

// ── Subscription timeline ──────────────────────────────────────────────────

router.get('/me/timeline', authenticate, async (req, res) => {
  try {
    const slug = req.user.rsl;
    if (!slug) return res.status(400).json({ error: 'No restaurant associated with this account' });

    const sub = await subscriptionService.getSubscription(slug);
    if (!sub) return res.json({ success: true, timeline: null });

    const events = await subscriptionService.getSubscriptionHistory(slug);
    res.json({
      success: true,
      timeline: {
        created: sub.createdAt,
        trialEnd: sub.trialEndsAt,
        periodEnd: sub.currentPeriodEnd,
        canceled: sub.canceledAt,
        restricted: sub.restrictedAt,
        scheduledDeletion: sub.scheduledDeletionAt,
        deleted: sub.deletedAt,
        restored: sub.restoredAt,
        upgradeHistory: sub.upgradeHistory ? JSON.parse(sub.upgradeHistory) : [],
        previousPlans: sub.previousPlans ? JSON.parse(sub.previousPlans) : [],
        events,
      },
    });
  } catch (err) {
    console.error('[Subscription] GET /me/timeline error:', err.message);
    res.status(500).json({ error: 'Failed to fetch subscription timeline' });
  }
});

export default router;
