import { SubscriptionState } from './subscriptionConstants.js';

export const SUBSCRIPTION_STATE_TRANSITIONS = Object.freeze({
  [SubscriptionState.NEW]: [SubscriptionState.FREE, SubscriptionState.TRIAL, SubscriptionState.ACTIVE, SubscriptionState.CANCELLED],
  [SubscriptionState.FREE]: [SubscriptionState.ACTIVE, SubscriptionState.TRIAL, SubscriptionState.EXPIRED, SubscriptionState.CANCELLED, SubscriptionState.DELETED],
  [SubscriptionState.TRIAL]: [SubscriptionState.ACTIVE, SubscriptionState.EXPIRED, SubscriptionState.GRACE, SubscriptionState.CANCELLED],
  [SubscriptionState.ACTIVE]: [SubscriptionState.GRACE, SubscriptionState.PAST_DUE, SubscriptionState.RESTRICTED, SubscriptionState.CANCELLED, SubscriptionState.ACTIVE],
  [SubscriptionState.GRACE]: [SubscriptionState.ACTIVE, SubscriptionState.PAST_DUE, SubscriptionState.RESTRICTED, SubscriptionState.CANCELLED],
  [SubscriptionState.PAST_DUE]: [SubscriptionState.ACTIVE, SubscriptionState.RESTRICTED, SubscriptionState.CANCELLED],
  [SubscriptionState.RESTRICTED]: [SubscriptionState.ACTIVE, SubscriptionState.ARCHIVED, SubscriptionState.CANCELLED],
  [SubscriptionState.CANCELLED]: [SubscriptionState.ACTIVE, SubscriptionState.ARCHIVED],
  [SubscriptionState.ARCHIVED]: [SubscriptionState.DELETED, SubscriptionState.ACTIVE],
  [SubscriptionState.DELETED]: [SubscriptionState.ACTIVE],
});

export function isValidSubscriptionTransition(from, to) {
  if (from === to) return true;
  const allowed = SUBSCRIPTION_STATE_TRANSITIONS[from];
  if (!allowed) return false;
  return allowed.includes(to);
}

export function assertValidTransition(from, to, context = '') {
  if (!isValidSubscriptionTransition(from, to)) {
    throw new Error(`Invalid subscription state transition: ${from} → ${to}${context ? ` (${context})` : ''}`);
  }
}
