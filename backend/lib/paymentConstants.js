export const PaymentState = Object.freeze({
  PENDING: 'PENDING',
  AUTHORIZED: 'AUTHORIZED',
  CAPTURED: 'CAPTURED',
  FAILED: 'FAILED',
  REFUNDED: 'REFUNDED',
  PARTIAL_REFUND: 'PARTIAL_REFUND',
  CANCELLED: 'CANCELLED',
  TIMEOUT: 'TIMEOUT',
});

export const ALL_PAYMENT_STATES = Object.values(PaymentState);

export const PAYMENT_STATE_TRANSITIONS = Object.freeze({
  [PaymentState.PENDING]: [PaymentState.AUTHORIZED, PaymentState.CAPTURED, PaymentState.FAILED, PaymentState.CANCELLED, PaymentState.TIMEOUT],
  [PaymentState.AUTHORIZED]: [PaymentState.CAPTURED, PaymentState.FAILED, PaymentState.REFUNDED],
  [PaymentState.CAPTURED]: [PaymentState.REFUNDED, PaymentState.PARTIAL_REFUND],
  [PaymentState.FAILED]: [PaymentState.PENDING],
  [PaymentState.REFUNDED]: [],
  [PaymentState.PARTIAL_REFUND]: [PaymentState.REFUNDED],
  [PaymentState.CANCELLED]: [],
  [PaymentState.TIMEOUT]: [PaymentState.PENDING],
});

export function isValidPaymentTransition(from, to) {
  const allowed = PAYMENT_STATE_TRANSITIONS[from];
  if (!allowed) return false;
  return allowed.includes(to);
}

export const WebhookEventType = Object.freeze({
  PAYMENT_AUTHORIZED: 'payment.authorized',
  PAYMENT_CAPTURED: 'payment.captured',
  PAYMENT_FAILED: 'payment.failed',
  REFUND_CREATED: 'refund.created',
  REFUND_PROCESSED: 'refund.processed',
  SUBSCRIPTION_CANCELLED: 'subscription.cancelled',
  SUBSCRIPTION_PAUSED: 'subscription.paused',
  SUBSCRIPTION_RESUMED: 'subscription.resumed',
});

export const ALL_WEBHOOK_EVENT_TYPES = Object.values(WebhookEventType);

export const WebhookStatus = Object.freeze({
  RECEIVED: 'RECEIVED',
  PROCESSED: 'PROCESSED',
  FAILED: 'FAILED',
  DUPLICATE: 'DUPLICATE',
  REJECTED: 'REJECTED',
});
