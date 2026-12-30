import prisma from '../db/index.js';
import { audit } from './auditLog.js';
import { SubscriptionState, SubscriptionEventType, BillingCycle } from '../lib/subscriptionConstants.js';
import { logSubscriptionEvent, getPlatformSettings, scheduleDeletion } from './subscriptionService.js';
import { enterGracePeriod, expireGracePeriod, getExpiredGracePeriods } from './gracePeriodService.js';
import { sendSubscriptionEmail, emailTemplates } from './emailService.js';

// ── Main Daily Processing ─────────────────────────────────────────────────────

export async function processDailyExpirations() {
  const results = { expired: 0, restricted: 0, deleted: 0, grace: 0, errors: [] };
  const now = new Date();

  try {
    // 1. Expire trials that have ended
    const expiredTrials = await prisma.subscription.findMany({
      where: {
        status: { in: [SubscriptionState.ACTIVE, SubscriptionState.TRIAL] },
        trialEndsAt: { lte: now, not: null },
      },
      include: { plan: true, restaurant: true },
    });

    for (const sub of expiredTrials) {
      try {
        if (sub.planType === 'FREE') {
          await expireTrialFree(sub, now);
          results.expired++;
        } else {
          await moveToGracePeriod(sub, now);
          results.grace++;
        }
      } catch (err) {
        results.errors.push({ slug: sub.restaurantSlug, error: err.message });
      }
    }

    // 2. Handle auto-renew for active subscriptions whose period ended
    const endedSubs = await prisma.subscription.findMany({
      where: {
        status: SubscriptionState.ACTIVE,
        trialType: 'NONE',
        currentPeriodEnd: { lte: now },
      },
      include: { plan: true, restaurant: true },
    });

    for (const sub of endedSubs) {
      try {
        if (sub.autoRenew) {
          await processAutoRenew(sub, now);
          results.expired++;
        } else {
          await moveToGracePeriod(sub, now);
          results.grace++;
        }
      } catch (err) {
        results.errors.push({ slug: sub.restaurantSlug, error: err.message });
      }
    }

    // 3. Process expired grace periods → restricted
    const expiredGrace = await getExpiredGracePeriods();
    for (const sub of expiredGrace) {
      try {
        await expireGracePeriod(sub.id);
        results.restricted++;
      } catch (err) {
        results.errors.push({ slug: sub.restaurantSlug, error: err.message });
      }
    }

    // 4. Process scheduled deletions
    const dueDeletions = await prisma.subscription.findMany({
      where: {
        scheduledDeletionAt: { lte: now },
        status: { not: SubscriptionState.DELETED },
      },
    });

    for (const sub of dueDeletions) {
      try {
        await prisma.subscription.update({
          where: { id: sub.id },
          data: {
            status: SubscriptionState.DELETED,
            deletedAt: now,
            scheduledDeletionAt: null,
          },
        });
        await logSubscriptionEvent(sub.id, 'DELETED', 'Automatically deleted after retention period');
        results.deleted++;
      } catch (err) {
        results.errors.push({ slug: sub.restaurantSlug, error: err.message });
      }
    }

  } catch (err) {
    results.errors.push({ general: err.message });
  }

  return results;
}

// ── Internal Helpers ─────────────────────────────────────────────────────────

async function expireTrialFree(sub, now) {
  await prisma.subscription.update({
    where: { id: sub.id },
    data: { status: SubscriptionState.EXPIRED },
  });
  await logSubscriptionEvent(sub.id, SubscriptionEventType.EXPIRED, 'Free trial expired');
  audit.subscription.subscriptionExpired(sub.restaurantSlug);
  await scheduleDeletion(sub.restaurantSlug);

  if (sub.restaurant?.email) {
    await sendSubscriptionEmail(
      sub.restaurant.email,
      ...Object.values(emailTemplates.trialEnding(sub.restaurant.name, 0)),
    );
  }
}

async function moveToGracePeriod(sub, now) {
  if (sub.subscriptionState === SubscriptionState.GRACE) return;
  await enterGracePeriod(sub.id, sub.autoRenew ? 'auto_renew_failed' : 'period_ended');
}

async function processAutoRenew(sub, now) {
  const plan = sub.plan;
  if (!plan) {
    await moveToGracePeriod(sub, now);
    return;
  }

  const billingCycle = sub.billingCycle || BillingCycle.MONTHLY;
  const periodEnd = billingCycle === BillingCycle.MONTHLY
    ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
    : new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

  await prisma.subscription.update({
    where: { id: sub.id },
    data: {
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
    },
  });

  await logSubscriptionEvent(sub.id, SubscriptionEventType.RENEWED,
    `Auto-renewed for ${billingCycle}`);

  audit.subscription.subscriptionUpdated(sub.restaurantSlug, ['auto-renew'], null);
}

// ── Reminder Processing ───────────────────────────────────────────────────────

export async function processDailyReminders() {
  const results = { sent: 0, errors: [] };
  const settings = await getPlatformSettings();

  const reminderConfigs = [
    { daysBefore: 7, type: 'SEVEN_DAYS' },
    { daysBefore: 3, type: 'THREE_DAYS' },
    { daysBefore: 1, type: 'ONE_DAY' },
    { daysBefore: 0, type: 'EXPIRY_DAY' },
  ];

  for (const config of reminderConfigs) {
    try {
      const subs = await getSubscriptionsExpiringOnDate(config.daysBefore);
      for (const sub of subs) {
        try {
          const existingReminder = await prisma.reminderLog.findFirst({
            where: {
              subscriptionId: sub.id,
              reminderType: config.type,
              sentAt: {
                gte: new Date(new Date().setHours(0, 0, 0, 0)),
              },
            },
          });
          if (existingReminder) continue;

          await prisma.reminderLog.create({
            data: {
              subscriptionId: sub.id,
              reminderType: config.type,
              channel: 'DASHBOARD',
              metadata: JSON.stringify({
                restaurantSlug: sub.restaurantSlug,
                planName: sub.plan?.name,
                periodEnd: sub.currentPeriodEnd,
                daysBefore: config.daysBefore,
              }),
            },
          });

          await logSubscriptionEvent(sub.id, SubscriptionEventType.REMINDER_SENT,
            `${config.type} reminder sent (${config.daysBefore} days before expiry)`);

          // Send email reminders for 7-day and 1-day
          if ((config.daysBefore === 7 || config.daysBefore === 1) && sub.restaurant?.email) {
            const tmpl = config.daysBefore === 7
              ? emailTemplates.renewalReminder(sub.restaurant.name, config.daysBefore)
              : emailTemplates.trialEnding(sub.restaurant.name, config.daysBefore);
            await sendSubscriptionEmail(sub.restaurant.email, tmpl.subject, tmpl.title, tmpl.message);
          }

          results.sent++;
        } catch (err) {
          results.errors.push({ slug: sub.restaurantSlug, reminderType: config.type, error: err.message });
        }
      }
    } catch (err) {
      results.errors.push({ reminderType: config.type, error: err.message });
    }
  }

  return results;
}

async function getSubscriptionsExpiringOnDate(daysBefore) {
  const now = new Date();
  const target = new Date(now.getTime() + daysBefore * 24 * 60 * 60 * 1000);
  const startOfDay = new Date(target);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(target);
  endOfDay.setHours(23, 59, 59, 999);

  return prisma.subscription.findMany({
    where: {
      OR: [
        {
          status: { in: [SubscriptionState.ACTIVE, SubscriptionState.TRIAL] },
          currentPeriodEnd: { gte: startOfDay, lte: endOfDay },
        },
        {
          status: { in: [SubscriptionState.ACTIVE, SubscriptionState.TRIAL] },
          trialEndsAt: { gte: startOfDay, lte: endOfDay },
        },
      ],
    },
    include: { plan: true, restaurant: true },
  });
}
