export const SubscriptionState = Object.freeze({
  NEW: 'NEW',
  FREE: 'FREE',
  TRIAL: 'TRIAL',
  ACTIVE: 'ACTIVE',
  GRACE: 'GRACE',
  EXPIRED: 'EXPIRED',
  PAST_DUE: 'PAST_DUE',
  CANCELLED: 'CANCELLED',
  SUSPENDED: 'SUSPENDED',
  RESTRICTED: 'RESTRICTED',
  ARCHIVED: 'ARCHIVED',
  DELETED: 'DELETED',
});

export const ALL_SUBSCRIPTION_STATES = Object.values(SubscriptionState);

export const TrialType = Object.freeze({
  NONE: 'NONE',
  FREE_3_DAY: 'FREE_3_DAY',
  TRIAL_14_DAY: 'TRIAL_14_DAY',
});

export const ALL_TRIAL_TYPES = Object.values(TrialType);

export const PlanType = Object.freeze({
  FREE: 'FREE',
  SMARTSERVE: 'SMARTSERVE',
  DINEPRO: 'DINEPRO',
});

export const ALL_PLAN_TYPES = Object.values(PlanType);

export const BillingCycle = Object.freeze({
  MONTHLY: 'MONTHLY',
  ANNUAL: 'ANNUAL',
});

export const GST_RATE = 0.18;

export function computeGstBreakdown(price, rate = GST_RATE) {
  const total = Math.round(price * (1 + rate) * 100) / 100;
  const tax = Math.round((total - price) * 100) / 100;
  return { base: price, tax, total };
}

export const ALL_BILLING_CYCLES = Object.values(BillingCycle);

export const PaymentStatus = Object.freeze({
  PENDING: 'PENDING',
  SUCCESS: 'SUCCESS',
  FAILED: 'FAILED',
  REFUNDED: 'REFUNDED',
});

export const InvoiceStatus = Object.freeze({
  PENDING: 'PENDING',
  PAID: 'PAID',
  VOID: 'VOID',
  REFUNDED: 'REFUNDED',
});

export const ReminderType = Object.freeze({
  SEVEN_DAYS: 'SEVEN_DAYS',
  THREE_DAYS: 'THREE_DAYS',
  ONE_DAY: 'ONE_DAY',
  EXPIRY_DAY: 'EXPIRY_DAY',
});

export const ALL_REMINDER_TYPES = Object.values(ReminderType);

export const ReminderChannel = Object.freeze({
  EMAIL: 'EMAIL',
  DASHBOARD: 'DASHBOARD',
});

export const SubscriptionEventType = Object.freeze({
  CREATED: 'CREATED',
  TRIAL_STARTED: 'TRIAL_STARTED',
  TRIAL_BLOCKED: 'TRIAL_BLOCKED',
  DUPLICATE_TRIAL: 'DUPLICATE_TRIAL',
  PLAN_PURCHASED: 'PLAN_PURCHASED',
  PLAN_CHANGED: 'PLAN_CHANGED',
  RENEWED: 'RENEWED',
  RENEWAL_FAILED: 'RENEWAL_FAILED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
  GRACE_STARTED: 'GRACE_STARTED',
  GRACE_ENDED: 'GRACE_ENDED',
  RESTRICTION_ENABLED: 'RESTRICTION_ENABLED',
  RESTRICTION_REMOVED: 'RESTRICTION_REMOVED',
  DELETION_SCHEDULED: 'DELETION_SCHEDULED',
  DELETION_CANCELLED: 'DELETION_CANCELLED',
  RESTAURANT_RESTORED: 'RESTAURANT_RESTORED',
  ARCHIVED: 'ARCHIVED',
  UPGRADED: 'UPGRADED',
  DOWNGRADED: 'DOWNGRADED',
  DOWNGRADE_SCHEDULED: 'DOWNGRADE_SCHEDULED',
  PAYMENT_AUTHORIZED: 'PAYMENT_AUTHORIZED',
  PAYMENT_CAPTURED: 'PAYMENT_CAPTURED',
  PAYMENT_SUCCESS: 'PAYMENT_SUCCESS',
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  PAYMENT_REFUNDED: 'PAYMENT_REFUNDED',
  REMINDER_SENT: 'REMINDER_SENT',
  WEBHOOK_RECEIVED: 'WEBHOOK_RECEIVED',
  WEBHOOK_PROCESSED: 'WEBHOOK_PROCESSED',
  EMAIL_SENT: 'EMAIL_SENT',
});

export const RESTRICTED_ACTIONS = Object.freeze([
  'create-order',
  'accept-order',
  'process-kot',
  'customer-order',
  'table-order',
  'qr-order',
  'payment-processing',
]);

export function canPerformAction(subscription, action) {
  if (!subscription) return false;
  if (subscription.status === SubscriptionState.ACTIVE) return true;
  if (subscription.status === SubscriptionState.TRIAL) return true;
  if (subscription.status === SubscriptionState.RESTRICTED) {
    return !RESTRICTED_ACTIONS.includes(action);
  }
  if (subscription.status === SubscriptionState.EXPIRED) return false;
  if (subscription.status === SubscriptionState.CANCELLED) return false;
  if (subscription.status === SubscriptionState.SUSPENDED) return false;
  if (subscription.status === SubscriptionState.DELETED) return false;
  if (subscription.status === SubscriptionState.PAST_DUE) {
    return !RESTRICTED_ACTIONS.includes(action);
  }
  return true;
}
