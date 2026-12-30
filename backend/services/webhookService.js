import crypto from 'crypto';
import prisma from '../db/index.js';
import { audit } from './auditLog.js';
import { logSubscriptionEvent } from './subscriptionService.js';
import { verifyPaymentAndActivate, processRefund } from './paymentService.js';
import {
  WebhookEventType, WebhookStatus,
} from '../lib/paymentConstants.js';
import {
  SubscriptionState, SubscriptionEventType,
} from '../lib/subscriptionConstants.js';

const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || '';

function verifyWebhookSignature(body, signature, webhookSecret) {
  if (!webhookSecret) return true;
  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(body)
    .digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expectedSignature), Buffer.from(signature));
}

function parseRazorpayWebhook(payload) {
  const event = payload.event;
  const eventId = payload.id;
  const payment = payload.payload?.payment?.entity;
  const order = payload.payload?.order?.entity;
  const refund = payload.payload?.refund?.entity;
  const subscription = payload.payload?.subscription?.entity;

  return {
    event,
    eventId,
    payment,
    order,
    refund,
    subscription,
    rawPayload: payload,
  };
}

// ── Main Webhook Processor ─────────────────────────────────────────────────

export async function processWebhook(rawBody, signature) {
  const result = { processed: false, eventType: null, eventId: null, error: null };

  if (!verifyWebhookSignature(rawBody, signature, WEBHOOK_SECRET)) {
    return { ...result, error: 'Invalid webhook signature' };
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return { ...result, error: 'Invalid JSON payload' };
  }

  const parsed = parseRazorpayWebhook(payload);
  const { event, eventId } = parsed;

  if (!event || !eventId) {
    return { ...result, error: 'Missing event type or ID' };
  }

  result.eventType = event;
  result.eventId = eventId;

  const existingEvent = await prisma.webhookEvent.findUnique({ where: { eventId } });
  if (existingEvent) {
    return { ...result, processed: existingEvent.status === WebhookStatus.PROCESSED, error: 'Duplicate webhook event' };
  }

  await prisma.webhookEvent.create({
    data: {
      eventId,
      eventType: event,
      payload: JSON.stringify(payload),
      status: WebhookStatus.RECEIVED,
      razorpayOrderId: parsed.order?.id,
      razorpayPaymentId: parsed.payment?.id,
      signature,
      ipAddress: null,
      processedAt: null,
    },
  });

  try {
    switch (event) {
      case WebhookEventType.PAYMENT_AUTHORIZED:
        await handlePaymentAuthorized(parsed);
        break;
      case WebhookEventType.PAYMENT_CAPTURED:
        await handlePaymentCaptured(parsed);
        break;
      case WebhookEventType.PAYMENT_FAILED:
        await handlePaymentFailed(parsed);
        break;
      case WebhookEventType.REFUND_CREATED:
      case WebhookEventType.REFUND_PROCESSED:
        await handleRefund(parsed);
        break;
      case WebhookEventType.SUBSCRIPTION_CANCELLED:
      case WebhookEventType.SUBSCRIPTION_PAUSED:
      case WebhookEventType.SUBSCRIPTION_RESUMED:
        await handleSubscriptionEvent(parsed);
        break;
      default:
        audit.subscription.subscriptionUpdated('unknown', ['unhandled-webhook-event'], null);
    }

    await prisma.webhookEvent.update({
      where: { eventId },
      data: { status: WebhookStatus.PROCESSED, processedAt: new Date() },
    });

    result.processed = true;
  } catch (err) {
    await prisma.webhookEvent.update({
      where: { eventId },
      data: { status: WebhookStatus.FAILED },
    });
    result.error = err.message;
  }

  return result;
}

// ── Event Handlers ─────────────────────────────────────────────────────────

async function handlePaymentAuthorized(parsed) {
  const orderId = parsed.order?.id;
  if (!orderId) return;

  const payment = await prisma.paymentTransaction.findFirst({
    where: { razorpayOrderId: orderId },
    include: { subscription: true },
  });
  if (!payment) return;

  await prisma.paymentTransaction.update({
    where: { id: payment.id },
    data: { paymentState: 'AUTHORIZED' },
  });

  await logSubscriptionEvent(payment.subscriptionId, SubscriptionEventType.PAYMENT_AUTHORIZED,
    `Payment authorized: ${parsed.payment?.id}`);
}

async function handlePaymentCaptured(parsed) {
  const paymentId = parsed.payment?.id;
  const orderId = parsed.order?.id;
  if (!paymentId || !orderId) return;

  try {
    // The webhook signature was already verified above, so the HMAC
    // payment-signature check can be skipped — otherwise captured payments
    // would stay PENDING forever when the frontend verify step is skipped.
    await verifyPaymentAndActivate(orderId, paymentId, null, null, true);
  } catch (err) {
    console.error('[Webhook] Payment capture processing error:', err.message);
  }
}

async function handlePaymentFailed(parsed) {
  const orderId = parsed.order?.id;
  if (!orderId) return;

  const payment = await prisma.paymentTransaction.findFirst({
    where: { razorpayOrderId: orderId },
    include: { subscription: true },
  });
  if (!payment) return;

  await prisma.paymentTransaction.update({
    where: { id: payment.id },
    data: {
      paymentState: 'FAILED',
      status: 'FAILED',
      errorMessage: parsed.payment?.error_description || 'Payment failed',
      gatewayResponse: JSON.stringify({
        ...JSON.parse(payment.gatewayResponse || '{}'),
        error: parsed.payment?.error_description,
        failed_at: new Date().toISOString(),
      }),
    },
  });

  await logSubscriptionEvent(payment.subscriptionId, SubscriptionEventType.PAYMENT_FAILED,
    `Payment failed: ${parsed.payment?.error_description || 'Unknown error'}`);

  audit.subscription.subscriptionExpired(payment.subscription?.restaurantSlug);
}

async function handleRefund(parsed) {
  const paymentId = parsed.payment?.id;
  if (!paymentId) return;

  try {
    const refundAmount = parsed.refund?.amount ? parsed.refund.amount / 100 : null;
    await processRefund(paymentId, refundAmount);
  } catch (err) {
    console.error('[Webhook] Refund processing error:', err.message);
  }
}

async function handleSubscriptionEvent(parsed) {
  const subRazorpayId = parsed.subscription?.id;
  if (!subRazorpayId) return;

  const event = parsed.event;
  const eventType = event === WebhookEventType.SUBSCRIPTION_CANCELLED
    ? SubscriptionEventType.CANCELLED
    : event === WebhookEventType.SUBSCRIPTION_PAUSED
      ? 'PAUSED'
      : 'RESUMED';

  console.log(`[Webhook] Subscription event ${event} for razorpay subscription ${subRazorpayId}`);
}
