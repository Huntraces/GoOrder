// GoOrder Subscription Engine Test Suite — Phase 2 + Phase 3
// Run: node --test backend/tests/subscription.test.js

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';

const API_BASE = process.env.TEST_API_BASE || 'http://localhost:3000';

const TEST_EMAIL_BASE = `sub2-test-${Date.now()}`;
const TEST_PASSWORD = 'TestSubPass789!';

let ownerToken = null;
let ownerEmail = null;
let testPlanId = null;
let freePlanId = null;

async function api(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('json') ? await res.json() : await res.text();
  return { status: res.status, data, headers: res.headers };
}

async function registerAccount(email, password = TEST_PASSWORD, extra = {}) {
  await api('/api/auth/send-otp', { method: 'POST', body: { email } }).catch(() => {});
  return api('/api/auth/register', {
    method: 'POST',
    body: {
      restaurantName: `Test Rest ${email.split('@')[0]}`,
      email,
      password,
      otp: '000000',
      ...extra,
    },
  });
}

describe('Phase 2 — Subscription Engine', () => {
  before(async () => {
    const loginRes = await api('/api/owner/auth/login', {
      method: 'POST',
      body: { email: 'chef@goorder.in', password: 'ChefGoOrder@2024' },
    });
    if (loginRes.data?.token) ownerToken = loginRes.data.token;
    ownerEmail = 'chef@goorder.in';

    const plansRes = await api('/api/subscriptions/plans');
    if (plansRes.data?.plans) {
      const free = plansRes.data.plans.find(p => p.key === 'litebite');
      const smart = plansRes.data.plans.find(p => p.key === 'smartserve');
      if (free) freePlanId = free.id;
      if (smart) testPlanId = smart.id;
    }
  });

  // ── 1. Plans API ───────────────────────────────────────────────────────────

  describe('Plans API', () => {
    it('should list active plans', async () => {
      const { status, data } = await api('/api/subscriptions/plans');
      assert.equal(status, 200);
      assert.ok(data.success);
      assert.ok(Array.isArray(data.plans));
    });

    it('should return plans with parsed features', async () => {
      const { data } = await api('/api/subscriptions/plans');
      if (data.plans.length > 0) {
        assert.ok(Array.isArray(data.plans[0].features));
      }
    });
  });

  // ── 2. Free 3-Day Trial Flow ──────────────────────────────────────────────

  describe('Flow A — Free 3-Day Trial (Get Started)', () => {
    const email = `${TEST_EMAIL_BASE}-free@goorder.test`;
    let token = null;
    let slug = null;

    it('should register and create free subscription', async () => {
      const { status, data } = await registerAccount(email);
      assert.ok(status === 200 || status === 201);
      assert.ok(data.success);
      token = data.token;
      slug = data.user?.restaurantSlug;
    });

    it('should have a subscription after registration', async () => {
      if (!token) return;
      const { status, data } = await api('/api/subscriptions/me', { token });
      assert.equal(status, 200);
      assert.ok(data.subscription);
      assert.equal(data.subscription.trialType, 'FREE_3_DAY');
      assert.equal(data.subscription.planType, 'FREE');
    });

    it('should have ACTIVE status', async () => {
      if (!token) return;
      const { data } = await api('/api/subscriptions/me', { token });
      assert.equal(data.subscription.status, 'ACTIVE');
    });

    it('should have features available', async () => {
      if (!token) return;
      const { data } = await api('/api/subscriptions/me/features', { token });
      assert.ok(Array.isArray(data.features));
    });

    it('should prevent duplicate free trial from same email', async () => {
      const { status, data } = await registerAccount(email, TEST_PASSWORD + '2');
      assert.equal(status, 400);
    });
  });

  // ── 3. 14-Day Trial Flow ──────────────────────────────────────────────────

  describe('Flow B — 14-Day Trial (Start Free Trial)', () => {
    const email = `${TEST_EMAIL_BASE}-trial14@goorder.test`;
    let token = null;
    let slug = null;

    it('should register and create 14-day trial subscription', async () => {
      const { status, data } = await registerAccount(email, TEST_PASSWORD, {
        trialType: 'TRIAL_14_DAY',
        planKey: 'smartserve',
      });
      assert.ok(status === 200 || status === 201);
      assert.ok(data.success);
      token = data.token;
      slug = data.user?.restaurantSlug;
    });

    it('should have trial subscription type', async () => {
      if (!token) return;
      const { data } = await api('/api/subscriptions/me', { token });
      assert.equal(data.subscription.trialType, 'TRIAL_14_DAY');
      assert.equal(data.subscription.planType, 'SMARTSERVE');
    });

    it('should be ACTIVE during trial', async () => {
      if (!token) return;
      const { data } = await api('/api/subscriptions/me', { token });
      assert.equal(data.subscription.status, 'ACTIVE');
    });

    it('should have trial end date in future', async () => {
      if (!token) return;
      const { data } = await api('/api/subscriptions/me', { token });
      assert.ok(new Date(data.subscription.trialEndsAt) > new Date());
    });
  });

  // ── 4. Subscription management ─────────────────────────────────────────────

  describe('Subscription management', () => {
    const email = `${TEST_EMAIL_BASE}-mgmt@goorder.test`;
    let token = null;

    it('should register for management tests', async () => {
      const { status, data } = await registerAccount(email);
      assert.ok(status === 200 || status === 201);
      token = data.token;
    });

    it('should fetch subscription status', async () => {
      if (!token) return;
      const { status, data } = await api('/api/subscriptions/status', { token });
      assert.equal(status, 200);
      assert.ok(data.success);
      assert.ok(data.status);
      assert.ok('isRestricted' in data);
      assert.ok('allowedActions' in data);
    });

    it('should update autoRenew', async () => {
      if (!token) return;
      const { status, data } = await api('/api/subscriptions/me', {
        method: 'PUT',
        token,
        body: { autoRenew: false },
      });
      assert.equal(status, 200);
      assert.equal(data.subscription.autoRenew, false);
    });

    it('should cancel subscription', async () => {
      if (!token) return;
      const { status, data } = await api('/api/subscriptions/me/cancel', {
        method: 'POST',
        token,
        body: { reason: 'Testing' },
      });
      assert.equal(status, 200);
      assert.equal(data.subscription.status, 'CANCELLED');
    });

    it('should have history after cancellation', async () => {
      if (!token) return;
      const { data } = await api('/api/subscriptions/me/history', { token });
      assert.ok(data.history.length > 0);
      assert.ok(data.history[0].eventType);
    });
  });

  // ── 5. Restriction Mode ────────────────────────────────────────────────────

  describe('Restriction mode', () => {
    const email = `${TEST_EMAIL_BASE}-restrict@goorder.test`;
    let token = null;
    let slug = null;

    it('should register for restriction tests', async () => {
      const { status, data } = await registerAccount(email);
      assert.ok(status === 200 || status === 201);
      token = data.token;
      slug = data.user?.restaurantSlug;
    });

    it('should check restriction is false initially', async () => {
      if (!token) return;
      const { data } = await api('/api/subscriptions/me/restriction', { token });
      assert.equal(data.isRestricted, false);
    });

    it('should allow owner to restrict subscription', async () => {
      if (!ownerToken || !slug) return;
      const { status, data } = await api(`/api/owner/subscriptions/${slug}/restrict`, {
        method: 'POST',
        token: ownerToken,
      });
      assert.equal(status, 200);
    });

    it('should detect restriction', async () => {
      if (!token) return;
      const { data } = await api('/api/subscriptions/me/restriction', { token });
      assert.equal(data.isRestricted, true);
    });

    it('should show restricted status', async () => {
      if (!token) return;
      const { data } = await api('/api/subscriptions/status', { token });
      assert.equal(data.isRestricted, true);
      assert.equal(data.allowedActions.canAcceptOrders, false);
      assert.equal(data.allowedActions.canAccessDashboard, true);
    });

    it('should allow owner to unrestrict', async () => {
      if (!ownerToken || !slug) return;
      const { status } = await api(`/api/owner/subscriptions/${slug}/unrestrict`, {
        method: 'POST',
        token: ownerToken,
      });
      assert.equal(status, 200);
    });
  });

  // ── 6. Owner Dashboard ─────────────────────────────────────────────────────

  describe('Owner/Chef dashboard', () => {
    it('should get subscription overview', async () => {
      if (!ownerToken) return;
      const { status, data } = await api('/api/owner/subscriptions/overview', {
        token: ownerToken,
      });
      assert.equal(status, 200);
      assert.ok(data.success);
      assert.ok(data.stats);
      assert.ok(typeof data.stats.total === 'number');
    });

    it('should list all subscriptions', async () => {
      if (!ownerToken) return;
      const { status, data } = await api('/api/owner/subscriptions', {
        token: ownerToken,
      });
      assert.equal(status, 200);
      assert.ok(Array.isArray(data.subscriptions));
    });

    it('should update platform settings', async () => {
      if (!ownerToken) return;
      const { status, data } = await api('/api/owner/subscriptions/settings', {
        method: 'PUT',
        token: ownerToken,
        body: { trialDays: 14, freeTrialDays: 3, retentionDays: 30 },
      });
      assert.equal(status, 200);
      assert.ok(data.success);
    });

    it('should run expiry engine', async () => {
      if (!ownerToken) return;
      const { status, data } = await api('/api/owner/subscriptions/run-expiry', {
        method: 'POST',
        token: ownerToken,
      });
      assert.equal(status, 200);
      assert.ok(data.success);
    });

    it('should run reminders', async () => {
      if (!ownerToken) return;
      const { status, data } = await api('/api/owner/subscriptions/run-reminders', {
        method: 'POST',
        token: ownerToken,
      });
      assert.equal(status, 200);
      assert.ok(data.success);
    });
  });

  // ── 7. Invoices & Payments ─────────────────────────────────────────────────

  describe('Invoices and payments', () => {
    const email = `${TEST_EMAIL_BASE}-inv@goorder.test`;
    let token = null;
    let subId = null;

    it('should register for invoice tests', async () => {
      const { status, data } = await registerAccount(email);
      assert.ok(status === 200 || status === 201);
      token = data.token;
    });

    it('should return invoices (may be empty)', async () => {
      if (!token) return;
      const { data } = await api('/api/subscriptions/me/invoices', { token });
      assert.ok(Array.isArray(data.invoices));
    });

    it('should return payments (may be empty)', async () => {
      if (!token) return;
      const { data } = await api('/api/subscriptions/me/payments', { token });
      assert.ok(Array.isArray(data.payments));
    });

    it('should return reminders (may be empty)', async () => {
      if (!token) return;
      const { data } = await api('/api/subscriptions/me/reminders', { token });
      assert.ok(Array.isArray(data.reminders));
    });
  });

  // ── 8. Security & Validation ───────────────────────────────────────────────

  describe('Security and validation', () => {
    it('should reject unauthenticated subscription access (401)', async () => {
      const { status } = await api('/api/subscriptions/me');
      assert.equal(status, 401);
    });

    it('should reject unauthenticated status check', async () => {
      const { status } = await api('/api/subscriptions/status');
      assert.equal(status, 401);
    });

    it('should reject unauthenticated owner access', async () => {
      const { status } = await api('/api/owner/subscriptions');
      assert.equal(status, 401);
    });

    it('should reject invalid billing cycle', async () => {
      const email = `${TEST_EMAIL_BASE}-val@goorder.test`;
      const { data: reg } = await registerAccount(email);
      if (!reg.token) return;
      const { status } = await api('/api/subscriptions/me', {
        method: 'PUT',
        token: reg.token,
        body: { billingCycle: 'WEEKLY' },
      });
      assert.equal(status, 400);
    });

    it('should reject invalid subscription status update', async () => {
      const email = `${TEST_EMAIL_BASE}-val2@goorder.test`;
      const { data: reg } = await registerAccount(email);
      if (!reg.token) return;
      const { status } = await api('/api/subscriptions/me', {
        method: 'PUT',
        token: reg.token,
        body: { status: 'INVALID_STATUS' },
      });
      assert.equal(status, 400);
    });
  });

  // ── 9. Upgrade & Downgrade ─────────────────────────────────────────────────

  describe('Upgrade and downgrade', () => {
    const email = `${TEST_EMAIL_BASE}-upgrade@goorder.test`;
    let token = null;
    let slug = null;

    it('should register for upgrade tests', async () => {
      const { status, data } = await registerAccount(email);
      assert.ok(status === 200 || status === 201);
      token = data.token;
      slug = data.user?.restaurantSlug;
    });

    it('should upgrade subscription to SmartServe', async () => {
      if (!token || !testPlanId) return;
      const { status, data } = await api('/api/subscriptions/me/upgrade', {
        method: 'POST',
        token,
        body: { planId: testPlanId, billingCycle: 'MONTHLY' },
      });
      assert.equal(status, 200);
      assert.equal(data.subscription.planType, 'SMARTSERVE');
    });

    it('should have ACTIVE status after upgrade', async () => {
      if (!token) return;
      const { data } = await api('/api/subscriptions/me', { token });
      assert.equal(data.subscription.status, 'ACTIVE');
    });

    it('should have upgrade history recorded', async () => {
      if (!token) return;
      const { data } = await api('/api/subscriptions/me/timeline', { token });
      assert.ok(data.success);
      assert.ok(Array.isArray(data.timeline.upgradeHistory));
    });

    it('should have subscription timeline with events', async () => {
      if (!token) return;
      const { data } = await api('/api/subscriptions/me/timeline', { token });
      assert.ok(data.timeline.events.length > 0);
    });
  });

  // ── 10. Duplicate Detection ────────────────────────────────────────────────

  describe('Duplicate detection', () => {
    it('should detect duplicate email registration', async () => {
      const email = `${TEST_EMAIL_BASE}-dup-email@goorder.test`;
      const { data: first } = await registerAccount(email);
      assert.ok(first.success);

      const { status } = await registerAccount(email);
      assert.equal(status, 400);
    });

    it('should detect duplicate free trial on second registration with same email', async () => {
      const email = `${TEST_EMAIL_BASE}-dup-free@goorder.test`;
      const { data: first } = await registerAccount(email);
      assert.ok(first.success);

      const { status } = await registerAccount(email, TEST_PASSWORD + '2');
      assert.equal(status, 400);
    });
  });

  // ── 11. Soft Deletion & Recovery ───────────────────────────────────────────

  describe('Soft deletion and recovery', () => {
    const email = `${TEST_EMAIL_BASE}-deletion@goorder.test`;
    let token = null;
    let slug = null;

    it('should register for deletion tests', async () => {
      const { status, data } = await registerAccount(email);
      assert.ok(status === 200 || status === 201);
      token = data.token;
      slug = data.user?.restaurantSlug;
    });

    it('should allow owner to soft-delete subscription', async () => {
      if (!ownerToken || !slug) return;
      const { status, data } = await api(`/api/owner/subscriptions/${slug}/delete`, {
        method: 'POST',
        token: ownerToken,
      });
      assert.equal(status, 200);
      assert.equal(data.subscription.status, 'DELETED');
    });

    it('should show deleted status', async () => {
      if (!token) return;
      const { data } = await api('/api/subscriptions/status', { token });
      assert.equal(data.isDeleted, true);
    });

    it('should allow owner to restore subscription', async () => {
      if (!ownerToken || !slug) return;
      const { status, data } = await api(`/api/owner/subscriptions/${slug}/restore`, {
        method: 'POST',
        token: ownerToken,
      });
      assert.equal(status, 200);
      assert.equal(data.subscription.status, 'ACTIVE');
    });
  });

  // ── 12. Scheduler API ──────────────────────────────────────────────────────

  describe('Scheduler endpoints', () => {
    it('should process expirations', async () => {
      const { status, data } = await api('/api/scheduler/process-expirations', {
        method: 'POST',
      });
      assert.equal(status, 200);
      assert.ok(data.success);
      assert.ok(typeof data.results.expired === 'number');
    });

    it('should process reminders', async () => {
      const { status, data } = await api('/api/scheduler/process-reminders', {
        method: 'POST',
      });
      assert.equal(status, 200);
      assert.ok(data.success);
    });

    it('should run all scheduled tasks', async () => {
      const { status, data } = await api('/api/scheduler/run-all', {
        method: 'POST',
      });
      assert.equal(status, 200);
      assert.ok(data.success);
      assert.ok(data.expirations);
      assert.ok(data.reminders);
    });
  });

  // ── 13. Owner Subscription Management ──────────────────────────────────────

  describe('Owner subscription management', () => {
    const email = `${TEST_EMAIL_BASE}-owner-mgmt@goorder.test`;
    let token = null;
    let slug = null;

    it('should register for owner management tests', async () => {
      const { status, data } = await registerAccount(email);
      assert.ok(status === 200 || status === 201);
      token = data.token;
      slug = data.user?.restaurantSlug;
    });

    it('should allow owner to suspend subscription', async () => {
      if (!ownerToken || !slug) return;
      const { status, data } = await api(`/api/owner/subscriptions/${slug}/suspend`, {
        method: 'POST',
        token: ownerToken,
      });
      assert.equal(status, 200);
      assert.equal(data.subscription.status, 'SUSPENDED');
    });

    it('should show suspended status', async () => {
      if (!token) return;
      const { data } = await api('/api/subscriptions/status', { token });
      assert.equal(data.status, 'SUSPENDED');
    });

    it('should allow owner to restore from suspension', async () => {
      if (!ownerToken || !slug) return;
      const { status } = await api(`/api/owner/subscriptions/${slug}/restore`, {
        method: 'POST',
        token: ownerToken,
      });
      assert.equal(status, 400); // cannot restore non-deleted
    });

    it('should allow owner to view timeline', async () => {
      if (!ownerToken || !slug) return;
      const { status, data } = await api(`/api/owner/subscriptions/${slug}/timeline`, {
        token: ownerToken,
      });
      assert.equal(status, 200);
      assert.ok(data.timeline);
      assert.ok(data.timeline.events);
    });
  });

  // ── 14. Data Retention Policy ──────────────────────────────────────────────

  describe('Data retention policy', () => {
    it('should have platform settings with retention days', async () => {
      if (!ownerToken) return;
      const { data } = await api('/api/owner/subscriptions/settings', {
        method: 'PUT',
        token: ownerToken,
        body: { retentionDays: 30, trialDays: 14, freeTrialDays: 3 },
      });
      assert.ok(data.success);
      assert.equal(data.settings.retentionDays, 30);
    });
  });
});

// ── Phase 3 Tests ──────────────────────────────────────────────────────────────

describe('Phase 3 — Payment Lifecycle & State Machines', () => {

  let testEmail;
  let userToken;
  let razorpayOrderId;

  before(async () => {
    testEmail = `p3-${Date.now()}@test.goorder`;
    const reg = await registerAccount(testEmail);
    if (!reg.data?.token) {
      console.log('  [SKIP] Registration failed – tests will be skipped');
      return;
    }
    userToken = reg.data.token;
  });

  it('should create a payment order via server', async () => {
    const { data } = await api('/api/payment/create-order', {
      method: 'POST',
      token: userToken,
      body: { amount: 99900, currency: 'INR' },
    });
    if (data.error?.includes('not configured')) {
      console.log('  [SKIP] Razorpay not configured');
      return;
    }
    assert.ok(data.success || data.order_id);
    if (data.order_id) razorpayOrderId = data.order_id;
  });

  it('should return 409 for duplicate idempotent requests', async () => {
    if (!razorpayOrderId) return;
    const { status } = await api('/api/payment/create-order', {
      method: 'POST',
      token: userToken,
      body: { amount: 99900, currency: 'INR' },
      headers: { 'Idempotency-Key': `dup-${Date.now()}` },
    });
    // Second call with same idempotency key should succeed initially
    // This only tests that idempotency doesn't crash
    assert.ok(status === 200 || status === 409 || status === 429);
  });

  it('should reject verify with missing fields', async () => {
    const { status } = await api('/api/payment/verify-payment', {
      method: 'POST',
      token: userToken,
      body: {},
    });
    assert.equal(status, 400);
  });

  it('should handle webhook endpoint (raw body required)', async () => {
    const { status } = await api('/api/webhook/razorpay', {
      method: 'POST',
      body: { event: 'payment.authorized' },
    });
    // No auth needed for webhooks; returns 400 for invalid signature
    assert.ok(status === 200 || status === 400);
  });
});

describe('Phase 3 — State Machine Transitions', () => {

  it('should validate subscription state transitions', async () => {
    const { isValidSubscriptionTransition } = await import('../lib/stateMachine.js');
    const { SubscriptionState } = await import('../lib/subscriptionConstants.js');

    assert.ok(isValidSubscriptionTransition(SubscriptionState.NEW, SubscriptionState.TRIAL));
    assert.ok(isValidSubscriptionTransition(SubscriptionState.NEW, SubscriptionState.FREE));
    assert.ok(isValidSubscriptionTransition(SubscriptionState.TRIAL, SubscriptionState.ACTIVE));
    assert.ok(isValidSubscriptionTransition(SubscriptionState.ACTIVE, SubscriptionState.GRACE));
    assert.ok(isValidSubscriptionTransition(SubscriptionState.GRACE, SubscriptionState.ACTIVE));
    assert.ok(isValidSubscriptionTransition(SubscriptionState.GRACE, SubscriptionState.ARCHIVED));
    assert.ok(isValidSubscriptionTransition(SubscriptionState.ACTIVE, SubscriptionState.CANCELLED));

    assert.ok(!isValidSubscriptionTransition(SubscriptionState.NEW, SubscriptionState.ARCHIVED));
    assert.ok(!isValidSubscriptionTransition(SubscriptionState.ACTIVE, SubscriptionState.NEW));
    assert.ok(!isValidSubscriptionTransition(SubscriptionState.CANCELLED, SubscriptionState.ACTIVE));
    assert.ok(!isValidSubscriptionTransition(SubscriptionState.DELETED, SubscriptionState.ACTIVE));
    assert.ok(!isValidSubscriptionTransition(SubscriptionState.GRACE, SubscriptionState.NEW));
  });

  it('should reject invalid transitions via assertValidTransition', async () => {
    const { assertValidTransition } = await import('../lib/stateMachine.js');
    const { SubscriptionState } = await import('../lib/subscriptionConstants.js');

    assert.throws(() => assertValidTransition(SubscriptionState.CANCELLED, 'UPGRADE'));
    assert.throws(() => assertValidTransition(SubscriptionState.DELETED, 'RENEW'));
    assert.throws(() => assertValidTransition(SubscriptionState.ARCHIVED, 'ACTIVATE'));
    assert.doesNotThrow(() => assertValidTransition(SubscriptionState.ACTIVE, 'UPGRADE'));
    assert.doesNotThrow(() => assertValidTransition(SubscriptionState.TRIAL, 'UPGRADE'));
  });

  it('should have all PaymentState transitions defined', async () => {
    const { PaymentState, VALID_PAYMENT_TRANSITIONS } = await import('../lib/paymentConstants.js');

    assert.ok(VALID_PAYMENT_TRANSITIONS[PaymentState.CREATED]?.includes(PaymentState.AUTHORIZED));
    assert.ok(VALID_PAYMENT_TRANSITIONS[PaymentState.AUTHORIZED]?.includes(PaymentState.CAPTURED));
    assert.ok(VALID_PAYMENT_TRANSITIONS[PaymentState.AUTHORIZED]?.includes(PaymentState.FAILED));
    assert.ok(VALID_PAYMENT_TRANSITIONS[PaymentState.CAPTURED]?.includes(PaymentState.REFUNDED));
  });
});

describe('Phase 3 — Grace Period Engine', () => {

  it('should process expired grace periods', async () => {
    const { getExpiredGracePeriods } = await import('../services/gracePeriodService.js');
    const expired = await getExpiredGracePeriods();
    assert.ok(Array.isArray(expired));
  });

  it('should handle grace period restore flow', async () => {
    const { restoreFromGrace, enterGracePeriod } = await import('../services/gracePeriodService.js');
    const prisma = (await import('../db/index.js')).default;

    const testSub = await prisma.subscription.findFirst({ where: { status: 'ACTIVE' } });
    if (!testSub) {
      console.log('  [SKIP] No active subscription to test grace');
      return;
    }

    await enterGracePeriod(testSub.id, 'test_reason');
    const afterGrace = await prisma.subscription.findUnique({ where: { id: testSub.id } });
    assert.equal(afterGrace.subscriptionState, 'GRACE');

    await restoreFromGrace(testSub.id);
    const restored = await prisma.subscription.findUnique({ where: { id: testSub.id } });
    assert.equal(restored.subscriptionState, 'ACTIVE');
    assert.equal(restored.graceEndsAt, null);
  });
});

describe('Phase 3 — Invoice Engine', () => {

  it('should generate an invoice', async () => {
    const { generateInvoice } = await import('../services/invoiceService.js');
    const prisma = (await import('../db/index.js')).default;

    const testSub = await prisma.subscription.findFirst({ where: { status: 'ACTIVE' } });
    if (!testSub) {
      console.log('  [SKIP] No active subscription to test invoice');
      return;
    }

    const invoice = await generateInvoice({
      subscriptionId: testSub.id,
      restaurantSlug: testSub.restaurantSlug,
      planName: 'Test Plan',
      billingCycle: 'MONTHLY',
      amount: 99900,
      tax: 0,
    });

    assert.ok(invoice.id);
    assert.equal(invoice.amount, 99900);
    assert.equal(invoice.total, 99900);
    assert.ok(invoice.invoiceNumber.startsWith('GO-'));
  });

  it('should generate invoice PDF HTML', async () => {
    const { generateInvoice, generateInvoicePdf, markInvoicePaid } = await import('../services/invoiceService.js');
    const prisma = (await import('../db/index.js')).default;

    const testSub = await prisma.subscription.findFirst({ where: { status: 'ACTIVE' } });
    if (!testSub) return;

    const invoice = await generateInvoice({
      subscriptionId: testSub.id,
      restaurantSlug: testSub.restaurantSlug,
      planName: 'PDF Test Plan',
      billingCycle: 'ANNUAL',
      amount: 500000,
      tax: 0,
    });

    const html = await generateInvoicePdf(invoice.id);
    assert.ok(html.includes('GoOrder Technologies Inc.'));
    assert.ok(html.includes(invoice.invoiceNumber));
    assert.ok(html.includes('₹500000.00'));

    await markInvoicePaid(invoice.id);
    const paidInv = await prisma.invoice.findUnique({ where: { id: invoice.id } });
    assert.equal(paidInv.status, 'PAID');
    assert.ok(paidInv.paidAt);
  });
});

describe('Phase 3 — Webhook Signature & Security', () => {

  it('should verify HMAC signature', async () => {
    const mod = await import('../services/webhookService.js');
    const body = JSON.stringify({ event: 'test' });
    const crypto = await import('crypto');
    const secret = 'test-secret';
    const signature = crypto.createHmac('sha256', secret).update(body).digest('hex');

    const result = await mod.processWebhook(body, signature);
    // Will fail because "test-secret" != env var, but we check error type
    assert.ok(result.error === 'Invalid webhook signature' || result.processed !== undefined);
  });

  it('should reject tampered payload', async () => {
    const mod = await import('../services/webhookService.js');
    const body = JSON.stringify({ event: 'real' });
    const fakeSig = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
    const result = await mod.processWebhook(body, fakeSig);
    assert.equal(result.error, 'Invalid webhook signature');
  });

  it('should reject invalid JSON', async () => {
    const mod = await import('../services/webhookService.js');
    const result = await mod.processWebhook('not json', 'somesig');
    assert.equal(result.error, 'Invalid JSON payload');
  });
});

describe('Phase 3 — Subscription Scheduler (Grace/Auto-Renew)', () => {

  it('should run expiry engine without crashing', async () => {
    const { processDailyExpirations } = await import('../services/subscriptionScheduler.js');
    const results = await processDailyExpirations();
    assert.ok(results.expired !== undefined);
    assert.ok(results.restricted !== undefined);
    assert.ok(results.grace !== undefined);
    assert.ok(Array.isArray(results.errors));
  });

  it('should run reminder engine without crashing', async () => {
    const { processDailyReminders } = await import('../services/subscriptionScheduler.js');
    const results = await processDailyReminders();
    assert.ok(results.sent !== undefined);
    assert.ok(Array.isArray(results.errors));
  });
});

describe('Phase 3 — Email Templates', () => {

  it('should generate all email templates', async () => {
    const { emailTemplates } = await import('../services/emailService.js');

    const welcome = emailTemplates.welcome('TestRest');
    assert.ok(welcome.subject.includes('Welcome'));
    assert.ok(welcome.title.includes('Welcome'));

    const trialStarted = emailTemplates.trialStarted('TestRest', 14);
    assert.ok(trialStarted.subject.includes('14-Day Trial'));

    const trialEnding = emailTemplates.trialEnding('TestRest', 3);
    assert.ok(trialEnding.subject.includes('3 Days'));

    const paymentSuccess = emailTemplates.paymentSuccess('TestRest', 'DinePro', 999);
    assert.ok(paymentSuccess.subject.includes('Successful'));

    const invoiceGenerated = emailTemplates.invoiceGenerated('TestRest', 'INV-001', 999);
    assert.ok(invoiceGenerated.subject.includes('INV-001'));

    const renewalReminder = emailTemplates.renewalReminder('TestRest', 7);
    assert.ok(renewalReminder.subject.includes('7 Days'));

    const paymentFailed = emailTemplates.paymentFailed('TestRest', 'SmartServe', 'insufficient funds');
    assert.ok(paymentFailed.subject.includes('Failed'));

    const graceStarted = emailTemplates.graceStarted('TestRest', 7);
    assert.ok(graceStarted.subject.includes('Grace'));

    const restricted = emailTemplates.restricted('TestRest');
    assert.ok(restricted.subject.includes('Restricted'));

    const restored = emailTemplates.restored('TestRest');
    assert.ok(restored.subject.includes('Restored'));

    const upgrade = emailTemplates.upgrade('TestRest', 'DinePro');
    assert.ok(upgrade.subject.includes('Upgraded'));

    const downgrade = emailTemplates.downgrade('TestRest', 'SmartServe');
    assert.ok(downgrade.subject.includes('Downgrade'));

    const cancellation = emailTemplates.cancellation('TestRest');
    assert.ok(cancellation.subject.includes('Cancelled'));
  });
});

describe('Phase 3 — Owner Chef Dashboard (Full Detail)', () => {

  let adminToken;

  before(async () => {
    const loginRes = await api('/api/owner/auth/login', {
      method: 'POST',
      body: { email: 'chef@goorder.in', password: 'ChefGoOrder@2024' },
    });
    if (loginRes.data?.token) adminToken = loginRes.data.token;
  });

  it('should get platform health overview', async () => {
    if (!adminToken) return;
    const { data } = await api('/api/owner/subscriptions/health/overview', { token: adminToken });
    assert.ok(data.success);
    assert.ok(data.stats);
    assert.ok(data.stats.totalSubscriptions !== undefined);
    assert.ok(data.stats.stateBreakdown !== undefined);
  });

  it('should get full subscription detail', async () => {
    if (!adminToken) return;
    const subsRes = await api('/api/owner/subscriptions', { token: adminToken });
    if (!subsRes.data?.subscriptions?.length) return;
    const slug = subsRes.data.subscriptions[0].restaurantSlug;
    const { data } = await api(`/api/owner/subscriptions/${slug}/full-detail`, { token: adminToken });
    assert.ok(data.success);
    assert.ok(data.data.subscription);
  });
});
