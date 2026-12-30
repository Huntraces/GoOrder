import prisma from '../db/index.js';
import { audit } from './auditLog.js';
import {
  SubscriptionState, TrialType, PlanType, BillingCycle,
  PaymentStatus, InvoiceStatus, SubscriptionEventType,
  ALL_SUBSCRIPTION_STATES, ALL_TRIAL_TYPES, ALL_PLAN_TYPES,
  ALL_BILLING_CYCLES,
} from '../lib/subscriptionConstants.js';

function sanitizeFeatures(features) {
  if (typeof features === 'string') {
    try { return JSON.parse(features); } catch { return []; }
  }
  return Array.isArray(features) ? features : [];
}

// ── Platform Settings ─────────────────────────────────────────────────────────

export async function getPlatformSettings() {
  let settings = await prisma.platformSettings.findUnique({ where: { id: 1 } });
  if (!settings) {
    settings = await prisma.platformSettings.create({ data: { id: 1 } });
  }
  return settings;
}

// ── Plans ──────────────────────────────────────────────────────────────────────

export async function getPlans(includeInactive = false) {
  const where = includeInactive ? {} : { isActive: true };
  const plans = await prisma.billingPlan.findMany({ where, orderBy: { sortOrder: 'asc' } });
  return plans.map(p => ({ ...p, features: sanitizeFeatures(p.features) }));
}

export async function getPlanById(id) {
  const plan = await prisma.billingPlan.findUnique({ where: { id } });
  if (!plan) return null;
  return { ...plan, features: sanitizeFeatures(plan.features) };
}

export async function getPlanByKey(key) {
  const plan = await prisma.billingPlan.findUnique({ where: { key } });
  if (!plan) return null;
  return { ...plan, features: sanitizeFeatures(plan.features) };
}

export async function createPlan(data, userId) {
  const { key, name, description, priceMonthly, priceAnnual, features, sortOrder } = data;
  const plan = await prisma.billingPlan.create({
    data: {
      key,
      name,
      description: description || null,
      priceMonthly: Number(priceMonthly),
      priceAnnual: Number(priceAnnual),
      features: Array.isArray(features) ? JSON.stringify(features) : '[]',
      sortOrder: sortOrder != null ? Number(sortOrder) : 0,
    },
  });
  audit.subscription.planCreated(plan.key, plan.name, userId);
  return plan;
}

export async function updatePlan(id, data, userId) {
  const existing = await prisma.billingPlan.findUnique({ where: { id } });
  if (!existing) throw new Error('Plan not found');

  const updateData = {};
  const changedFields = [];
  const allowedFields = ['name', 'description', 'priceMonthly', 'priceAnnual', 'features', 'sortOrder', 'isActive'];

  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      if (field === 'features') {
        updateData.features = Array.isArray(data.features) ? JSON.stringify(data.features) : '[]';
      } else if (['priceMonthly', 'priceAnnual', 'sortOrder'].includes(field)) {
        updateData[field] = Number(data[field]);
      } else {
        updateData[field] = data[field];
      }
      changedFields.push(field);
    }
  }

  if (changedFields.length === 0) return existing;

  const plan = await prisma.billingPlan.update({ where: { id }, data: updateData });
  audit.subscription.planUpdated(plan.key, plan.name, changedFields, userId);
  return plan;
}

export async function deactivatePlan(id, userId) {
  const existing = await prisma.billingPlan.findUnique({ where: { id } });
  if (!existing) throw new Error('Plan not found');
  if (!existing.isActive) return existing;

  const activeCount = await prisma.subscription.count({ where: { planId: id, status: { in: ['ACTIVE', 'TRIAL'] } } });
  if (activeCount > 0) throw new Error('Cannot deactivate plan with active subscriptions');

  const plan = await prisma.billingPlan.update({ where: { id }, data: { isActive: false } });
  audit.subscription.planDeactivated(plan.key, plan.name, userId);
  return plan;
}

// ── Fingerprint / Duplicate Detection ─────────────────────────────────────────

export async function getOrCreateFingerprint(slug, data = {}) {
  let fp = await prisma.restaurantFingerprint.findUnique({ where: { restaurantSlug: slug } });
  if (!fp) {
    fp = await prisma.restaurantFingerprint.create({
      data: {
        restaurantSlug: slug,
        email: data.email || null,
        phone: data.phone || null,
        gst: data.gst || null,
        ipAddresses: data.ip ? JSON.stringify([data.ip]) : '[]',
        deviceFingerprints: data.deviceFingerprint ? JSON.stringify([data.deviceFingerprint]) : '[]',
      },
    });
  }
  return fp;
}

export async function updateFingerprint(slug, data) {
  const fp = await prisma.restaurantFingerprint.findUnique({ where: { restaurantSlug: slug } });
  if (!fp) return null;

  const updateData = {};
  if (data.email) updateData.email = data.email;
  if (data.phone) updateData.phone = data.phone;
  if (data.gst) updateData.gst = data.gst;

  if (data.ip) {
    const ips = JSON.parse(fp.ipAddresses || '[]');
    if (!ips.includes(data.ip)) ips.push(data.ip);
    updateData.ipAddresses = JSON.stringify(ips);
  }

  if (data.deviceFingerprint) {
    const dfs = JSON.parse(fp.deviceFingerprints || '[]');
    if (!dfs.includes(data.deviceFingerprint)) dfs.push(data.deviceFingerprint);
    updateData.deviceFingerprints = JSON.stringify(dfs);
  }

  return prisma.restaurantFingerprint.update({ where: { restaurantSlug: slug }, data: updateData });
}

export async function checkDuplicateTrial(email, ip, deviceFingerprint, phone = null, gst = null) {
  const matches = [];

  const byEmail = await prisma.restaurantFingerprint.findFirst({ where: { email } });
  if (byEmail) matches.push('email');

  if (phone) {
    const byPhone = await prisma.restaurantFingerprint.findFirst({ where: { phone } });
    if (byPhone) matches.push('phone');
  }

  if (gst) {
    const byGst = await prisma.restaurantFingerprint.findFirst({ where: { gst } });
    if (byGst) matches.push('gst');
  }

  if (ip) {
    const allFps = await prisma.restaurantFingerprint.findMany();
    for (const fp of allFps) {
      const ips = JSON.parse(fp.ipAddresses || '[]');
      if (ips.includes(ip)) { matches.push('ip'); break; }
    }
  }

  if (deviceFingerprint) {
    const allFps = await prisma.restaurantFingerprint.findMany();
    for (const fp of allFps) {
      const dfs = JSON.parse(fp.deviceFingerprints || '[]');
      if (dfs.includes(deviceFingerprint)) { matches.push('device'); break; }
    }
  }

  return matches.length > 0 ? matches : null;
}

export async function hasUsedFreeTrial(email) {
  const fp = await prisma.restaurantFingerprint.findFirst({ where: { email } });
  if (!fp) return false;
  return fp.hasUsedFreeTrial;
}

export async function hasUsedPaidTrial(email) {
  const fp = await prisma.restaurantFingerprint.findFirst({ where: { email } });
  if (!fp) return false;
  return fp.hasUsedPaidTrial;
}

export async function markTrialUsed(slug, trialType) {
  const fp = await prisma.restaurantFingerprint.findUnique({ where: { restaurantSlug: slug } });
  if (!fp) return;

  const updateData = { lastTrialType: trialType };
  if (trialType === TrialType.FREE_3_DAY) updateData.hasUsedFreeTrial = true;
  if (trialType === TrialType.TRIAL_14_DAY) updateData.hasUsedPaidTrial = true;

  await prisma.restaurantFingerprint.update({ where: { restaurantSlug: slug }, data: updateData });
}

// ── Subscription Creation (3 entry flows) ──────────────────────────────────────

export async function createFreeSubscription(slug, planId, options = {}) {
  const settings = await getPlatformSettings();
  if (!settings.isFreePlanEnabled) throw new Error('Free plan is currently disabled');

  const hasUsed = await hasUsedFreeTrial(options.email);
  if (hasUsed) throw new Error('Free trial has already been used from this account');

  const plan = await prisma.billingPlan.findUnique({ where: { id: planId } });
  if (!plan || !plan.isActive) throw new Error('Plan not found or inactive');

  const existing = await prisma.subscription.findUnique({ where: { restaurantSlug: slug } });
  if (existing) throw new Error('Subscription already exists');

  const now = new Date();
  const trialEnd = new Date(now.getTime() + settings.freeTrialDays * 24 * 60 * 60 * 1000);

  const sub = await prisma.subscription.create({
    data: {
      restaurantSlug: slug,
      planId,
      status: SubscriptionState.ACTIVE,
      trialType: TrialType.FREE_3_DAY,
      planType: PlanType.FREE,
      currentPeriodStart: now,
      currentPeriodEnd: trialEnd,
      trialEndsAt: trialEnd,
      ipAddress: options.ip || null,
      deviceFingerprint: options.deviceFingerprint || null,
    },
  });

  await markTrialUsed(slug, TrialType.FREE_3_DAY);
  await updateFingerprint(slug, { email: options.email, ip: options.ip, deviceFingerprint: options.deviceFingerprint });
  await logSubscriptionEvent(sub.id, SubscriptionEventType.TRIAL_STARTED, `Free 3-day trial started`);
  audit.subscription.trialStarted(slug, TrialType.FREE_3_DAY);
  return sub;
}

export async function createTrialSubscription(slug, planId, options = {}) {
  const settings = await getPlatformSettings();
  if (!settings.isPaidTrialEnabled) throw new Error('Paid trial is currently disabled');

  const hasUsed = await hasUsedPaidTrial(options.email);
  if (hasUsed) throw new Error('14-day trial has already been used from this account');

  const plan = await prisma.billingPlan.findUnique({ where: { id: planId } });
  if (!plan || !plan.isActive) throw new Error('Plan not found or inactive');

  const existing = await prisma.subscription.findUnique({ where: { restaurantSlug: slug } });
  if (existing) throw new Error('Subscription already exists');

  const now = new Date();
  const trialEnd = new Date(now.getTime() + settings.trialDays * 24 * 60 * 60 * 1000);

  const sub = await prisma.subscription.create({
    data: {
      restaurantSlug: slug,
      planId,
      status: SubscriptionState.ACTIVE,
      trialType: TrialType.TRIAL_14_DAY,
      planType: PlanType.SMARTSERVE,
      billingCycle: BillingCycle.MONTHLY,
      currentPeriodStart: now,
      currentPeriodEnd: trialEnd,
      trialEndsAt: trialEnd,
      ipAddress: options.ip || null,
      deviceFingerprint: options.deviceFingerprint || null,
    },
  });

  await markTrialUsed(slug, TrialType.TRIAL_14_DAY);
  await updateFingerprint(slug, { email: options.email, ip: options.ip, deviceFingerprint: options.deviceFingerprint });
  await logSubscriptionEvent(sub.id, SubscriptionEventType.TRIAL_STARTED, `14-day trial started`);
  audit.subscription.trialStarted(slug, TrialType.TRIAL_14_DAY);
  return sub;
}

export async function createPaidSubscription(slug, planId, billingCycle = BillingCycle.MONTHLY, options = {}) {
  const plan = await prisma.billingPlan.findUnique({ where: { id: planId } });
  if (!plan || !plan.isActive) throw new Error('Plan not found or inactive');

  if (!ALL_BILLING_CYCLES.includes(billingCycle)) throw new Error('Invalid billing cycle');

  const existing = await prisma.subscription.findUnique({ where: { restaurantSlug: slug } });
  if (existing) {
    if (existing.status === SubscriptionState.DELETED) {
      throw new Error('This account has been deleted and cannot be reactivated');
    }
    if (existing.status === SubscriptionState.ACTIVE || existing.status === SubscriptionState.TRIAL) {
      throw new Error('An active subscription already exists');
    }
  }

  const now = new Date();
  const finalCycle = billingCycle || BillingCycle.MONTHLY;
  const periodEnd = finalCycle === BillingCycle.MONTHLY
    ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
    : new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

  const planKey = plan.key;
  const planType = planKey === 'dinepro' ? PlanType.DINEPRO : PlanType.SMARTSERVE;

  if (existing) {
    const updated = await prisma.subscription.update({
      where: { restaurantSlug: slug },
      data: {
        planId,
        status: SubscriptionState.ACTIVE,
        trialType: TrialType.NONE,
        planType,
        billingCycle,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        trialEndsAt: null,
        canceledAt: null,
        restrictedAt: null,
        scheduledDeletionAt: null,
        autoRenew: true,
        ipAddress: options.ip || null,
        deviceFingerprint: options.deviceFingerprint || null,
      },
    });

    await logSubscriptionEvent(updated.id, SubscriptionEventType.PLAN_PURCHASED, `Plan purchased: ${plan.name} (${billingCycle})`);
    audit.subscription.planPurchased(slug, plan.key, billingCycle);
    return updated;
  }

  const sub = await prisma.subscription.create({
    data: {
      restaurantSlug: slug,
      planId,
      status: SubscriptionState.ACTIVE,
      trialType: TrialType.NONE,
      planType,
      billingCycle,
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
      autoRenew: true,
      ipAddress: options.ip || null,
      deviceFingerprint: options.deviceFingerprint || null,
    },
  });

  await logSubscriptionEvent(sub.id, SubscriptionEventType.PLAN_PURCHASED, `Plan purchased: ${plan.name} (${billingCycle})`);
  audit.subscription.planPurchased(slug, plan.key, billingCycle);
  return sub;
}

// ── Subscription Queries ───────────────────────────────────────────────────────

export async function getSubscription(slug) {
  const sub = await prisma.subscription.findUnique({
    where: { restaurantSlug: slug },
    include: {
      plan: true,
      payments: { orderBy: { createdAt: 'desc' }, take: 5 },
      invoices: { orderBy: { createdAt: 'desc' }, take: 5 },
      events: { orderBy: { createdAt: 'desc' }, take: 10 },
      reminders: { orderBy: { sentAt: 'desc' }, take: 5 },
    },
  });
  if (!sub) return null;
  return { ...sub, plan: { ...sub.plan, features: sanitizeFeatures(sub.plan.features) } };
}

export async function getSubscriptionById(id) {
  const sub = await prisma.subscription.findUnique({
    where: { id },
    include: { plan: true },
  });
  if (!sub) return null;
  return { ...sub, plan: { ...sub.plan, features: sanitizeFeatures(sub.plan.features) } };
}

export async function getAllSubscriptions(filters = {}) {
  const where = {};
  if (filters.status) where.status = filters.status;
  if (filters.planType) where.planType = filters.planType;
  if (filters.trialType) where.trialType = filters.trialType;

  return prisma.subscription.findMany({
    where,
    include: { plan: true },
    orderBy: { createdAt: 'desc' },
  });
}

// ── Subscription Management ────────────────────────────────────────────────────

export async function updateSubscription(slug, data, userId) {
  const sub = await prisma.subscription.findUnique({ where: { restaurantSlug: slug } });
  if (!sub) throw new Error('Subscription not found');

  const updateData = {};
  const changedFields = [];

  if (data.planId !== undefined) {
    const plan = await prisma.billingPlan.findUnique({ where: { id: data.planId } });
    if (!plan) throw new Error('Plan not found');
    if (!plan.isActive) throw new Error('Plan is not active');
    updateData.planId = data.planId;
    const planKey = plan.key;
    updateData.planType = planKey === 'dinepro' ? PlanType.DINEPRO : planKey === 'free' ? PlanType.FREE : PlanType.SMARTSERVE;
    changedFields.push('planId');
  }

  if (data.billingCycle !== undefined) {
    if (!ALL_BILLING_CYCLES.includes(data.billingCycle)) throw new Error('Invalid billing cycle');
    updateData.billingCycle = data.billingCycle;
    changedFields.push('billingCycle');
  }

  if (data.autoRenew !== undefined) {
    updateData.autoRenew = Boolean(data.autoRenew);
    changedFields.push('autoRenew');
  }

  if (data.status !== undefined) {
    if (!ALL_SUBSCRIPTION_STATES.includes(data.status)) throw new Error('Invalid subscription status');
    updateData.status = data.status;
    if (data.status === SubscriptionState.CANCELLED) updateData.canceledAt = new Date();
    if (data.status === SubscriptionState.RESTRICTED) updateData.restrictedAt = new Date();
    changedFields.push('status');
  }

  if (data.trialEndsAt !== undefined) {
    updateData.trialEndsAt = data.trialEndsAt ? new Date(data.trialEndsAt) : null;
    changedFields.push('trialEndsAt');
  }

  if (data.currentPeriodEnd !== undefined) {
    updateData.currentPeriodEnd = data.currentPeriodEnd ? new Date(data.currentPeriodEnd) : null;
    changedFields.push('currentPeriodEnd');
  }

  if (data.subscriptionState !== undefined) {
    updateData.subscriptionState = data.subscriptionState;
    changedFields.push('subscriptionState');
  }

  if (data.graceEndsAt !== undefined) {
    updateData.graceEndsAt = data.graceEndsAt ? new Date(data.graceEndsAt) : null;
    changedFields.push('graceEndsAt');
  }

  if (data.archivedAt !== undefined) {
    updateData.archivedAt = data.archivedAt ? new Date(data.archivedAt) : null;
    changedFields.push('archivedAt');
  }

  if (data.scheduledDeletionAt !== undefined) {
    updateData.scheduledDeletionAt = data.scheduledDeletionAt ? new Date(data.scheduledDeletionAt) : null;
    changedFields.push('scheduledDeletionAt');
  }

  if (data.restrictedAt !== undefined) {
    updateData.restrictedAt = data.restrictedAt ? new Date(data.restrictedAt) : null;
    changedFields.push('restrictedAt');
  }

  if (changedFields.length === 0) return sub;

  const updated = await prisma.subscription.update({ where: { restaurantSlug: slug }, data: updateData });
  await logSubscriptionEvent(updated.id, SubscriptionEventType.UPDATED, `Subscription updated: ${changedFields.join(', ')}`);
  audit.subscription.subscriptionUpdated(slug, changedFields, userId);
  return updated;
}

export async function cancelSubscription(slug, reason = null, userId) {
  const sub = await prisma.subscription.findUnique({ where: { restaurantSlug: slug } });
  if (!sub) throw new Error('Subscription not found');
  if (sub.status === SubscriptionState.CANCELLED) throw new Error('Subscription is already cancelled');

  const updated = await prisma.subscription.update({
    where: { restaurantSlug: slug },
    data: {
      status: SubscriptionState.CANCELLED,
      canceledAt: new Date(),
      autoRenew: false,
    },
  });

  await logSubscriptionEvent(updated.id, SubscriptionEventType.CANCELLED, reason || 'Subscription cancelled');
  audit.subscription.subscriptionCanceled(slug, reason, userId);
  return updated;
}

export async function upgradeSubscription(slug, newPlanId, billingCycle, userId) {
  const sub = await prisma.subscription.findUnique({ where: { restaurantSlug: slug } });
  if (!sub) throw new Error('Subscription not found');

  const plan = await prisma.billingPlan.findUnique({ where: { id: newPlanId } });
  if (!plan || !plan.isActive) throw new Error('Plan not found or inactive');

  const now = new Date();
  const finalCycle = billingCycle || sub.billingCycle || BillingCycle.MONTHLY;
  const periodEnd = finalCycle === BillingCycle.MONTHLY
    ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
    : new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

  const planKey = plan.key;
  const planType = planKey === 'dinepro' ? PlanType.DINEPRO : PlanType.SMARTSERVE;

  const upgradeHistory = JSON.parse(sub.upgradeHistory || '[]');
  upgradeHistory.push({
    from: sub.planType,
    to: planType,
    fromPlanId: sub.planId,
    toPlanId: newPlanId,
    date: now.toISOString(),
    type: 'upgrade',
  });

  const previousPlans = JSON.parse(sub.previousPlans || '[]');
  if (!previousPlans.includes(sub.planType)) previousPlans.push(sub.planType);

  const updated = await prisma.subscription.update({
    where: { restaurantSlug: slug },
    data: {
      plan: { connect: { id: newPlanId } },
      planType,
      status: SubscriptionState.ACTIVE,
      billingCycle: finalCycle,
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
      trialEndsAt: null,
      trialType: TrialType.NONE,
      restrictedAt: null,
      scheduledDeletionAt: null,
      graceEndsAt: null,
      autoRenew: true,
      upgradeHistory: JSON.stringify(upgradeHistory),
      previousPlans: JSON.stringify(previousPlans),
    },
  });

  await logSubscriptionEvent(updated.id, SubscriptionEventType.UPGRADED, `Upgraded to ${plan.name}`);
  audit.subscription.subscriptionUpdated(slug, ['upgrade'], userId);
  return updated;
}

export async function downgradeSubscription(slug, newPlanId, userId) {
  const sub = await prisma.subscription.findUnique({ where: { restaurantSlug: slug } });
  if (!sub) throw new Error('Subscription not found');

  const plan = await prisma.billingPlan.findUnique({ where: { id: newPlanId } });
  if (!plan || !plan.isActive) throw new Error('Plan not found or inactive');

  const planKey = plan.key;
  const planType = planKey === 'dinepro' ? PlanType.DINEPRO : planKey === 'free' ? PlanType.FREE : PlanType.SMARTSERVE;

  const upgradeHistory = JSON.parse(sub.upgradeHistory || '[]');
  upgradeHistory.push({
    from: sub.planType,
    to: planType,
    fromPlanId: sub.planId,
    toPlanId: newPlanId,
    date: new Date().toISOString(),
    type: 'downgrade',
  });

  const previousPlans = JSON.parse(sub.previousPlans || '[]');
  if (!previousPlans.includes(sub.planType)) previousPlans.push(sub.planType);

  const updated = await prisma.subscription.update({
    where: { restaurantSlug: slug },
    data: {
      plan: { connect: { id: newPlanId } },
      planType,
      upgradeHistory: JSON.stringify(upgradeHistory),
      previousPlans: JSON.stringify(previousPlans),
    },
  });

  await logSubscriptionEvent(updated.id, SubscriptionEventType.DOWNGRADED, `Downgraded to ${plan.name}`);
  audit.subscription.subscriptionUpdated(slug, ['downgrade'], userId);
  return updated;
}

// ── Feature Access ────────────────────────────────────────────────────────────

export async function getSubscriptionFeatures(slug) {
  const sub = await prisma.subscription.findUnique({
    where: { restaurantSlug: slug },
    include: { plan: true },
  });
  if (!sub) return [];
  const features = sanitizeFeatures(sub.plan.features);
  return features;
}

export async function checkFeatureAccess(slug, featureKey) {
  const sub = await prisma.subscription.findUnique({
    where: { restaurantSlug: slug },
    include: { plan: true },
  });
  if (!sub) return false;
  if (![SubscriptionState.ACTIVE, SubscriptionState.TRIAL].includes(sub.status)) return false;
  const features = sanitizeFeatures(sub.plan.features);
  return features.includes(featureKey);
}

// ── Restriction Mode ──────────────────────────────────────────────────────────

export async function enableRestriction(slug, userId) {
  const sub = await prisma.subscription.findUnique({ where: { restaurantSlug: slug } });
  if (!sub) throw new Error('Subscription not found');

  const updated = await prisma.subscription.update({
    where: { restaurantSlug: slug },
    data: { status: SubscriptionState.RESTRICTED, restrictedAt: new Date() },
  });

  await logSubscriptionEvent(updated.id, SubscriptionEventType.RESTRICTION_ENABLED, 'Restriction mode enabled');
  audit.subscription.restrictionEnabled(slug, userId);
  return updated;
}

export async function disableRestriction(slug, userId) {
  const sub = await prisma.subscription.findUnique({ where: { restaurantSlug: slug } });
  if (!sub) throw new Error('Subscription not found');

  const updated = await prisma.subscription.update({
    where: { restaurantSlug: slug },
    data: { status: SubscriptionState.ACTIVE, restrictedAt: null },
  });

  await logSubscriptionEvent(updated.id, SubscriptionEventType.RESTRICTION_REMOVED, 'Restriction mode removed');
  audit.subscription.restrictionRemoved(slug, userId);
  return updated;
}

export async function isRestricted(slug) {
  const sub = await prisma.subscription.findUnique({ where: { restaurantSlug: slug } });
  if (!sub) return false;
  return sub.status === SubscriptionState.RESTRICTED || sub.status === SubscriptionState.PAST_DUE;
}

// ── Payments ──────────────────────────────────────────────────────────────────

export async function recordPayment(data) {
  const { subscriptionId, razorpayOrderId, razorpayPaymentId, amount, currency = 'INR', status = 'SUCCESS', gatewayResponse = {} } = data;

  if (!Object.values(PaymentStatus).includes(status)) throw new Error('Invalid payment status');

  const payment = await prisma.paymentTransaction.create({
    data: {
      subscriptionId,
      razorpayOrderId: razorpayOrderId || null,
      razorpayPaymentId: razorpayPaymentId || null,
      amount: Number(amount),
      currency,
      status,
      gatewayResponse: JSON.stringify(gatewayResponse),
    },
  });

  const sub = await prisma.subscription.findUnique({ where: { id: subscriptionId } });
  audit.subscription.paymentRecorded(sub?.restaurantSlug, payment.id, amount, status);
  return payment;
}

export async function getPaymentHistory(slug) {
  const sub = await prisma.subscription.findUnique({
    where: { restaurantSlug: slug },
    select: { id: true },
  });
  if (!sub) return [];
  return prisma.paymentTransaction.findMany({
    where: { subscriptionId: sub.id },
    orderBy: { createdAt: 'desc' },
  });
}

// ── Invoices ──────────────────────────────────────────────────────────────────

export async function createInvoice(data) {
  const { subscriptionId, restaurantSlug, amount, tax = 0, billingPeriodStart, billingPeriodEnd, notes } = data;

  const total = Number(amount) + Number(tax);
  const invoiceNumber = `INV-${Date.now().toString().slice(-8)}-${Math.floor(1000 + Math.random() * 9000)}`;

  const invoice = await prisma.invoice.create({
    data: {
      invoiceNumber,
      subscriptionId,
      restaurantSlug,
      amount: Number(amount),
      tax: Number(tax),
      total,
      billingPeriodStart: billingPeriodStart ? new Date(billingPeriodStart) : null,
      billingPeriodEnd: billingPeriodEnd ? new Date(billingPeriodEnd) : null,
      notes: notes || null,
    },
  });

  audit.subscription.invoiceGenerated(restaurantSlug, invoiceNumber, total);
  return invoice;
}

export async function getInvoices(slug, statusFilter = null) {
  const sub = await prisma.subscription.findUnique({
    where: { restaurantSlug: slug },
    select: { id: true },
  });
  if (!sub) return [];

  const where = { subscriptionId: sub.id };
  if (statusFilter && Object.values(InvoiceStatus).includes(statusFilter)) {
    where.status = statusFilter;
  }

  return prisma.invoice.findMany({ where, orderBy: { createdAt: 'desc' } });
}

export async function updateInvoiceStatus(invoiceId, status) {
  if (!Object.values(InvoiceStatus).includes(status)) throw new Error('Invalid invoice status');
  const updateData = { status };
  if (status === InvoiceStatus.PAID) updateData.paidAt = new Date();
  return prisma.invoice.update({ where: { id: invoiceId }, data: updateData });
}

// ── Subscription History ──────────────────────────────────────────────────────

async function logSubscriptionEvent(subscriptionId, eventType, description, metadata = {}) {
  try {
    await prisma.subscriptionEvent.create({
      data: {
        subscriptionId,
        eventType,
        description: description || null,
        metadata: JSON.stringify(metadata),
      },
    });
  } catch (err) {
    console.error('[SubscriptionEvent] Failed to log event:', err.message);
  }
}

export { logSubscriptionEvent };

export async function getSubscriptionHistory(slug) {
  const sub = await prisma.subscription.findUnique({
    where: { restaurantSlug: slug },
    select: { id: true },
  });
  if (!sub) return [];
  return prisma.subscriptionEvent.findMany({
    where: { subscriptionId: sub.id },
    orderBy: { createdAt: 'desc' },
  });
}

// ── Data Retention ────────────────────────────────────────────────────────────

export async function scheduleDeletion(slug) {
  const settings = await getPlatformSettings();
  const deletionDate = new Date(Date.now() + settings.retentionDays * 24 * 60 * 60 * 1000);

  const updated = await prisma.subscription.update({
    where: { restaurantSlug: slug },
    data: { scheduledDeletionAt: deletionDate },
  });

  await logSubscriptionEvent(updated.id, SubscriptionEventType.DELETION_SCHEDULED,
    `Deletion scheduled for ${deletionDate.toISOString()}`);
  audit.subscription.deletionScheduled(slug, deletionDate);
  return updated;
}

export async function cancelDeletion(slug) {
  const sub = await prisma.subscription.findUnique({ where: { restaurantSlug: slug } });
  if (!sub) throw new Error('Subscription not found');

  const updated = await prisma.subscription.update({
    where: { restaurantSlug: slug },
    data: { scheduledDeletionAt: null },
  });

  await logSubscriptionEvent(updated.id, SubscriptionEventType.DELETION_CANCELLED, 'Scheduled deletion cancelled');
  audit.subscription.deletionCancelled(slug);
  return updated;
}

export async function softDeleteSubscription(slug) {
  const updated = await prisma.subscription.update({
    where: { restaurantSlug: slug },
    data: {
      status: SubscriptionState.DELETED,
      deletedAt: new Date(),
      scheduledDeletionAt: null,
    },
  });

  await logSubscriptionEvent(updated.id, 'DELETED', 'Subscription soft-deleted');
  audit.subscription.subscriptionExpired(slug);
  return updated;
}

export async function restoreSubscription(slug, userId) {
  const sub = await prisma.subscription.findUnique({ where: { restaurantSlug: slug } });
  if (!sub) throw new Error('Subscription not found');
  if (sub.status !== SubscriptionState.DELETED) throw new Error('Subscription is not deleted');

  const updated = await prisma.subscription.update({
    where: { restaurantSlug: slug },
    data: {
      status: SubscriptionState.ACTIVE,
      deletedAt: null,
      restoredAt: new Date(),
      scheduledDeletionAt: null,
    },
  });

  await logSubscriptionEvent(updated.id, SubscriptionEventType.RESTAURANT_RESTORED, 'Subscription restored');
  audit.subscription.subscriptionUpdated(slug, ['restore'], userId);
  return updated;
}

// ── Reminder Logging ──────────────────────────────────────────────────────────

export async function logReminder(subscriptionId, reminderType, channel = 'EMAIL', metadata = {}) {
  return prisma.reminderLog.create({
    data: {
      subscriptionId,
      reminderType,
      channel,
      metadata: JSON.stringify(metadata),
    },
  });
}

export async function getReminderHistory(slug) {
  const sub = await prisma.subscription.findUnique({
    where: { restaurantSlug: slug },
    select: { id: true },
  });
  if (!sub) return [];
  return prisma.reminderLog.findMany({
    where: { subscriptionId: sub.id },
    orderBy: { sentAt: 'desc' },
  });
}

// ── Scheduler Interface ───────────────────────────────────────────────────────

export async function getSubscriptionsDueForProcessing() {
  const now = new Date();
  return prisma.subscription.findMany({
    where: {
      status: { in: [SubscriptionState.ACTIVE, SubscriptionState.TRIAL] },
      currentPeriodEnd: { lte: now },
    },
    include: { plan: true },
  });
}

export async function getSubscriptionsExpiringSoon(daysAhead = 7) {
  const future = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return prisma.subscription.findMany({
    where: {
      status: { in: [SubscriptionState.ACTIVE, SubscriptionState.TRIAL] },
      currentPeriodEnd: { lte: future, gte: new Date() },
    },
    include: { plan: true },
  });
}

export async function getTrialsEndingSoon(daysAhead = 3) {
  const future = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return prisma.subscription.findMany({
    where: {
      trialEndsAt: { lte: future, gte: new Date() },
    },
    include: { plan: true },
  });
}

export async function getSubscriptionsScheduledForDeletion() {
  const now = new Date();
  return prisma.subscription.findMany({
    where: {
      scheduledDeletionAt: { lte: now },
      status: { not: SubscriptionState.DELETED },
    },
    include: { plan: true },
  });
}

export async function getSubscriptionsNeedingReminder(daysBefore, reminderType) {
  const target = new Date(Date.now() + daysBefore * 24 * 60 * 60 * 1000);
  const start = new Date(target.getTime() - 12 * 60 * 60 * 1000);
  const end = new Date(target.getTime() + 12 * 60 * 60 * 1000);

  return prisma.subscription.findMany({
    where: {
      status: { in: [SubscriptionState.ACTIVE, SubscriptionState.TRIAL] },
      currentPeriodEnd: { gte: start, lte: end },
    },
    include: { plan: true },
  });
}
