import prisma from '../db/index.js';
import { audit } from './auditLog.js';
import { logSubscriptionEvent } from './subscriptionService.js';
import { sendSubscriptionEmail, emailTemplates } from './emailService.js';
import {
  SubscriptionState,
  SubscriptionEventType,
} from '../lib/subscriptionConstants.js';

export async function enterGracePeriod(subscriptionId, reason = 'payment_failed') {
  const subscription = await prisma.subscription.update({
    where: { id: subscriptionId },
    data: {
      status: SubscriptionState.GRACE,
      subscriptionState: SubscriptionState.GRACE,
      graceEndsAt: new Date(Date.now() + getGracePeriodMs()),
    },
    include: { restaurant: true, plan: true },
  });

  await logSubscriptionEvent(subscriptionId, SubscriptionEventType.GRACE_STARTED,
    `Grace period started: ${reason}`);

  await sendSubscriptionEmail(
    subscription.restaurant.email,
    ...Object.values(emailTemplates.graceStarted(subscription.restaurant.name, getGracePeriodDays())),
    { 'Plan': subscription.plan?.name || '-', 'Grace Ends': subscription.graceEndsAt?.toLocaleDateString() },
  );

  audit.subscription.subscriptionExpired(subscription.restaurantSlug);
  return subscription;
}

export async function expireGracePeriod(subscriptionId) {
  const subscription = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
    include: { restaurant: true },
  });
  if (!subscription) throw new Error('Subscription not found');

  await prisma.subscription.update({
    where: { id: subscriptionId },
    data: {
      status: SubscriptionState.RESTRICTED,
      subscriptionState: SubscriptionState.ARCHIVED,
      archivedAt: new Date(),
      graceEndsAt: null,
    },
  });

  await logSubscriptionEvent(subscriptionId, SubscriptionEventType.SUBSCRIPTION_EXPIRED,
    'Grace period expired — account restricted');

  await sendSubscriptionEmail(
    subscription.restaurant.email,
    ...Object.values(emailTemplates.restricted(subscription.restaurant.name)),
  );

  audit.subscription.subscriptionExpired(subscription.restaurantSlug);
}

export async function restoreFromGrace(subscriptionId) {
  const subscription = await prisma.subscription.update({
    where: { id: subscriptionId },
    data: {
      status: SubscriptionState.ACTIVE,
      subscriptionState: SubscriptionState.ACTIVE,
      graceEndsAt: null,
    },
    include: { restaurant: true },
  });

  await logSubscriptionEvent(subscriptionId, SubscriptionEventType.RENEWED,
    'Restored from grace period');

  await sendSubscriptionEmail(
    subscription.restaurant.email,
    ...Object.values(emailTemplates.restored(subscription.restaurant.name)),
  );

  audit.subscription.subscriptionUpdated(subscription.restaurantSlug, ['restored'], null);
  return subscription;
}

export async function getExpiredGracePeriods() {
  return prisma.subscription.findMany({
    where: {
      subscriptionState: SubscriptionState.GRACE,
      graceEndsAt: { lte: new Date() },
    },
    include: { restaurant: true, plan: true },
  });
}

function getGracePeriodMs() {
  return getGracePeriodDays() * 24 * 60 * 60 * 1000;
}

function getGracePeriodDays() {
  return Number(process.env.GRACE_PERIOD_DAYS) || 7;
}
