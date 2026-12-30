import Razorpay from 'razorpay';
import crypto from 'crypto';
import prisma from '../db/index.js';
import { audit } from './auditLog.js';
import {
  PaymentState, ALL_PAYMENT_STATES, isValidPaymentTransition,
} from '../lib/paymentConstants.js';
import {
  SubscriptionState, TrialType, PlanType, BillingCycle,
  PaymentStatus, InvoiceStatus, SubscriptionEventType,
  ALL_BILLING_CYCLES, computeGstBreakdown,
} from '../lib/subscriptionConstants.js';
import { assertValidTransition } from '../lib/stateMachine.js';
import { logSubscriptionEvent, getPlatformSettings, getPlanByKey, getPlanById } from './subscriptionService.js';
import { sendSubscriptionEmail, emailTemplates } from './emailService.js';
import { generateReceiptPdf } from './invoiceService.js';

let razorpayInstance;
function getRazorpay() {
  if (!razorpayInstance) {
    if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
      razorpayInstance = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
      });
    }
  }
  return razorpayInstance;
}

// ── Idempotency ─────────────────────────────────────────────────────────────

export async function checkIdempotency(key) {
  if (!key) return null;
  const existing = await prisma.idempotencyKey.findUnique({ where: { id: key } });
  return existing;
}

export async function setIdempotency(key, resource, operation, response, statusCode = 200) {
  if (!key) return;
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await prisma.idempotencyKey.upsert({
    where: { id: key },
    create: { id: key, resource, operation, response: JSON.stringify(response), statusCode, expiresAt },
    update: { response: JSON.stringify(response), statusCode, expiresAt },
  });
}

// ── Payment Lock ────────────────────────────────────────────────────────────

const PENDING_EXPIRY_MS = 30 * 60 * 1000;

export async function checkPaymentLock(subscriptionId) {
  const pending = await prisma.paymentTransaction.findFirst({
    where: {
      subscriptionId,
      paymentState: { in: [PaymentState.PENDING, PaymentState.AUTHORIZED] },
    },
    orderBy: { createdAt: 'desc' },
  });
  if (pending && Date.now() - new Date(pending.createdAt).getTime() > PENDING_EXPIRY_MS) {
    await prisma.paymentTransaction.update({
      where: { id: pending.id },
      data: {
        paymentState: PaymentState.FAILED,
        status: PaymentStatus.FAILED,
        errorMessage: 'Expired',
      },
    });
    return null;
  }
  return pending;
}

export async function cancelPendingPayment(subscriptionId) {
  const pending = await prisma.paymentTransaction.findFirst({
    where: {
      subscriptionId,
      paymentState: { in: [PaymentState.PENDING, PaymentState.AUTHORIZED] },
    },
    orderBy: { createdAt: 'desc' },
  });
  if (pending) {
    await prisma.paymentTransaction.update({
      where: { id: pending.id },
      data: {
        paymentState: PaymentState.FAILED,
        status: PaymentStatus.FAILED,
        errorMessage: 'Cancelled by user',
      },
    });
  }
  return { cancelled: !!pending };
}

// ── Create Razorpay Order ───────────────────────────────────────────────────

export async function createPaymentOrder(slug, planId, billingCycle = BillingCycle.MONTHLY, idempotencyKey = null) {
  if (idempotencyKey) {
    const existing = await checkIdempotency(idempotencyKey);
    if (existing) {
      return { idempotent: true, ...JSON.parse(existing.response) };
    }
  }

  const plan = await prisma.billingPlan.findUnique({ where: { id: planId } });
  if (!plan || !plan.isActive) throw new Error('Plan not found or inactive');
  if (!ALL_BILLING_CYCLES.includes(billingCycle)) throw new Error('Invalid billing cycle');

  const price = billingCycle === BillingCycle.MONTHLY ? plan.priceMonthly : plan.priceAnnual;
  if (price <= 0) throw new Error('Plan price must be greater than zero');

  const { base, tax, total } = computeGstBreakdown(price);

  let sub = await prisma.subscription.findUnique({ where: { restaurantSlug: slug } });

  const paymentLock = sub ? await checkPaymentLock(sub.id) : null;
  if (paymentLock) {
    await prisma.paymentTransaction.update({
      where: { id: paymentLock.id },
      data: {
        paymentState: PaymentState.CANCELLED,
        status: PaymentStatus.FAILED,
        errorMessage: 'Auto-cancelled — new payment initiated',
      },
    });
  }

  const razorpay = getRazorpay();
  if (!razorpay) throw new Error('Razorpay is not configured');

  const amountInPaise = Math.round(total * 100);

  const razorpayOrder = await razorpay.orders.create({
    amount: amountInPaise,
    currency: 'INR',
    receipt: `rcpt_${slug}_${Date.now()}`,
    notes: {
      restaurantSlug: slug,
      planId: String(planId),
      planName: plan.name,
      billingCycle,
    },
  });

  const tx = await prisma.$transaction(async (txPrisma) => {
      if (!sub) {
        sub = await txPrisma.subscription.create({
          data: {
            restaurantSlug: slug,
            planId,
            status: SubscriptionState.PENDING,
            trialType: TrialType.NONE,
            planType: plan.key === 'dinepro' ? PlanType.DINEPRO : PlanType.SMARTSERVE,
            billingCycle,
            currentPeriodStart: new Date(),
          },
        });
      } else {
        sub = await txPrisma.subscription.update({
          where: { id: sub.id },
          data: {
            planId,
            planType: plan.key === 'dinepro' ? PlanType.DINEPRO : PlanType.SMARTSERVE,
            billingCycle: billingCycle || sub.billingCycle,
          },
        });
      }

    const payment = await txPrisma.paymentTransaction.create({
      data: {
        subscriptionId: sub.id,
        razorpayOrderId: razorpayOrder.id,
        amount: price,
        currency: 'INR',
        status: PaymentStatus.PENDING,
        paymentState: PaymentState.PENDING,
        idempotencyKey,
        gatewayResponse: JSON.stringify({
          razorpay_order_id: razorpayOrder.id,
          amount: amountInPaise,
          currency: 'INR',
        }),
      },
    });

    await txPrisma.subscriptionEvent.create({
      data: {
        subscriptionId: sub.id,
        eventType: SubscriptionEventType.PAYMENT_AUTHORIZED,
        description: `Payment order created: ${razorpayOrder.id} for ${plan.name} (${billingCycle})`,
        metadata: JSON.stringify({ razorpayOrderId: razorpayOrder.id, amount: price, planId, billingCycle }),
      },
    });

    return payment;
  });

  audit.subscription.paymentRecorded(slug, tx.id, price, 'PENDING');

  const response = {
    success: true,
    order_id: razorpayOrder.id,
    amount: amountInPaise,
    currency: 'INR',
    planName: plan.name,
    planId: plan.id,
    billingCycle,
    paymentId: tx.id,
  };

  if (idempotencyKey) {
    await setIdempotency(idempotencyKey, 'payment', 'create_order', response);
  }

  return response;
}

// ── Verify Payment & Activate Subscription ─────────────────────────────────

// Shared helper: marks a payment as captured and activates the subscription.
// `payment` must include its subscription relation (with plan).
async function capturePaymentAndActivate(payment, razorpayPaymentId, razorpaySignature) {
  const sub = payment.subscription;
  const now = new Date();
  const periodEnd = sub.billingCycle === BillingCycle.MONTHLY
    ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
    : new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

  const result = await prisma.$transaction(async (txPrisma) => {
    const current = await txPrisma.paymentTransaction.findUnique({ where: { id: payment.id } });
    if (current.paymentState === PaymentState.CAPTURED) {
      return { alreadyProcessed: true, payment: current, subscription: sub, invoice: null };
    }

    await txPrisma.paymentTransaction.update({
      where: { id: payment.id },
      data: {
        razorpayPaymentId,
        razorpaySignature,
        status: PaymentStatus.SUCCESS,
        paymentState: PaymentState.CAPTURED,
        gatewayResponse: JSON.stringify({
          razorpay_order_id: payment.razorpayOrderId,
          razorpay_payment_id: razorpayPaymentId,
          razorpay_signature: razorpaySignature,
          captured_at: now.toISOString(),
        }),
      },
    });

    await txPrisma.subscription.update({
      where: { id: sub.id },
      data: {
        status: SubscriptionState.ACTIVE,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        trialEndsAt: null,
        trialType: TrialType.NONE,
        restrictedAt: null,
        scheduledDeletionAt: null,
        canceledAt: null,
        autoRenew: true,
      },
    });

    const planName = sub.plan?.name || 'Unknown';
    const existingInvoice = await txPrisma.invoice.findFirst({
      where: { razorpayOrderId: payment.razorpayOrderId },
    });

    let invoice = existingInvoice;
    if (!existingInvoice) {
      const invoiceNumber = `INV-${Date.now().toString().slice(-8)}-${Math.floor(1000 + Math.random() * 9000)}`;
      const breakdown = computeGstBreakdown(payment.amount);
      invoice = await txPrisma.invoice.create({
        data: {
          invoiceNumber,
          subscriptionId: sub.id,
          restaurantSlug: sub.restaurantSlug,
          planName,
          billingCycle: sub.billingCycle,
          amount: breakdown.base,
          tax: breakdown.tax,
          total: breakdown.total,
          gst: '18%',
          status: InvoiceStatus.PAID,
          billingPeriodStart: now,
          billingPeriodEnd: periodEnd,
          razorpayOrderId: payment.razorpayOrderId,
          razorpayPaymentId,
          paidAt: now,
          paymentMethod: 'RAZORPAY',
        },
      });
      await txPrisma.paymentTransaction.update({
        where: { id: payment.id },
        data: { invoiceId: invoice.id },
      });
    }

    await txPrisma.subscriptionEvent.create({
      data: {
        subscriptionId: sub.id,
        eventType: SubscriptionEventType.PAYMENT_SUCCESS,
        description: `Payment successful: ${razorpayPaymentId} for ${planName} (₹${payment.amount})`,
        metadata: JSON.stringify({
          razorpayPaymentId, razorpayOrderId: payment.razorpayOrderId, amount: payment.amount, invoiceNumber: invoice?.invoiceNumber,
        }),
      },
    });

    if (!existingInvoice) {
      await txPrisma.subscriptionEvent.create({
        data: {
          subscriptionId: sub.id,
          eventType: SubscriptionEventType.PLAN_PURCHASED,
          description: `Plan activated: ${planName} (${sub.billingCycle})`,
        },
      });
    }

    audit.subscription.planPurchased(sub.restaurantSlug, sub.plan?.key, sub.billingCycle);

    return {
      payment: { ...payment, status: PaymentStatus.SUCCESS, paymentState: PaymentState.CAPTURED },
      invoice,
      subscription: sub,
    };
  });

  return result;
}

// Sends the owner a payment-status email with the receipt PDF attached.
async function sendPaymentReceiptEmail(payment, invoice, subscription) {
  try {
    const owner = await prisma.user.findFirst({ where: { restaurantSlug: subscription.restaurantSlug } });
    if (!owner?.email) return;

    const restaurant = await prisma.restaurant.findUnique({ where: { slug: subscription.restaurantSlug } });
    const restaurantName = restaurant?.name || subscription.restaurantSlug;
    const planName = invoice?.planName || subscription.plan?.name || 'Unknown';
    const attachmentName = `GoOrder-Receipt-${invoice?.invoiceNumber || payment.id}.pdf`;

    let attachments = [];
    try {
      const pdf = await generateReceiptPdf(invoice?.id || invoice);
      attachments = [{ filename: attachmentName, content: pdf, contentType: 'application/pdf' }];
    } catch (pdfErr) {
      console.error('[Payment] Failed to generate receipt PDF:', pdfErr.message);
    }

    const details = {
      'Invoice No': invoice?.invoiceNumber || '-',
      Plan: planName,
      Billing: subscription.billingCycle,
      Amount: `₹${Number(invoice?.total || payment.amount).toFixed(2)}`,
      Status: 'PAID',
      'Payment ID': payment.razorpayPaymentId || '-',
      'Order ID': payment.razorpayOrderId || '-',
      'Payment Date': invoice?.paidAt ? new Date(invoice.paidAt).toLocaleString() : new Date().toLocaleString(),
    };

    const tmpl = emailTemplates.paymentSuccess(restaurantName, planName, Number(invoice?.total || payment.amount).toFixed(2));
    await sendSubscriptionEmail(
      owner.email,
      tmpl.subject,
      tmpl.title,
      `${tmpl.message} Your payment receipt is attached.`,
      details,
      attachments,
    );
  } catch (err) {
    console.error('[Payment] Failed to send receipt email:', err.message);
  }
}

export async function verifyPaymentAndActivate(razorpayOrderId, razorpayPaymentId, razorpaySignature, idempotencyKey = null, skipSignatureCheck = false) {
  if (idempotencyKey) {
    const existing = await checkIdempotency(idempotencyKey);
    if (existing) {
      return { idempotent: true, ...JSON.parse(existing.response) };
    }
  }

  const secret = process.env.RAZORPAY_KEY_SECRET;

  if (!skipSignatureCheck) {
    if (!secret) throw new Error('Razorpay secret not configured');

    const hmac = crypto.createHmac('sha256', secret);
    hmac.update(`${razorpayOrderId}|${razorpayPaymentId}`);
    const expectedSig = hmac.digest('hex');
    if (expectedSig !== razorpaySignature) {
      throw new Error('Invalid payment signature');
    }
  }

  const payment = await prisma.paymentTransaction.findFirst({
    where: { razorpayOrderId },
    include: { subscription: { include: { plan: true } } },
  });

  if (!payment) throw new Error('Payment transaction not found');
  if (payment.paymentState === PaymentState.CAPTURED) {
    return { alreadyProcessed: true, payment };
  }
  if (!isValidPaymentTransition(payment.paymentState, PaymentState.CAPTURED)) {
    throw new Error(`Invalid payment state transition: ${payment.paymentState} → CAPTURED`);
  }

  const result = await capturePaymentAndActivate(payment, razorpayPaymentId, razorpaySignature);
  if (result.alreadyProcessed) {
    return { alreadyProcessed: true, payment: result.payment };
  }

  await sendPaymentReceiptEmail(result.payment, result.invoice, result.subscription);

  const encryptedPaymentId = crypto
    .createHmac('sha256', secret)
    .update(razorpayPaymentId)
    .digest('hex')
    .substring(0, 20)
    .toUpperCase();

  const response = {
    success: true,
    message: 'Payment verified and subscription activated',
    razorpayPaymentId,
    razorpayOrderId,
    encryptedPaymentId,
    invoiceNumber: result.invoice?.invoiceNumber,
    invoiceId: result.invoice?.id,
    subscriptionStatus: SubscriptionState.ACTIVE,
  };

  if (idempotencyKey) {
    await setIdempotency(idempotencyKey, 'payment', 'verify_payment', response);
  }

  return response;
}

// ── Reconcile Payment Status with Razorpay ─────────────────────────────────

function safeParseJson(str) {
  if (!str) return {};
  try { return JSON.parse(str); } catch { return {}; }
}

const RAZORPAY_STATUS_MAP = {
  created: { status: PaymentStatus.PENDING, paymentState: PaymentState.PENDING },
  pending: { status: PaymentStatus.PENDING, paymentState: PaymentState.PENDING },
  authorized: { status: PaymentStatus.PENDING, paymentState: PaymentState.AUTHORIZED },
  captured: { status: PaymentStatus.SUCCESS, paymentState: PaymentState.CAPTURED },
  paid: { status: PaymentStatus.SUCCESS, paymentState: PaymentState.CAPTURED },
  failed: { status: PaymentStatus.FAILED, paymentState: PaymentState.FAILED },
  cancelled: { status: PaymentStatus.FAILED, paymentState: PaymentState.CANCELLED },
  refunded: { status: PaymentStatus.REFUNDED, paymentState: PaymentState.REFUNDED },
  partially_refunded: { status: PaymentStatus.REFUNDED, paymentState: PaymentState.PARTIAL_REFUND },
};

async function fetchPaymentEntityFromRazorpay(payment) {
  const razorpay = getRazorpay();
  if (!razorpay) return null;
  if (!payment.razorpayOrderId) return null;
  try {
    if (payment.razorpayPaymentId) {
      return await razorpay.payments.fetch(payment.razorpayPaymentId);
    }
    const res = await razorpay.orders.fetchPayments(payment.razorpayOrderId);
    if (res?.items?.length) {
      const captured = res.items.find(i => i.status === 'captured');
      return captured || res.items[0];
    }
    const order = await razorpay.orders.fetch(payment.razorpayOrderId);
    if (order) return { id: order.id, status: order.status, amount: order.amount };
  } catch (err) {
    console.error(`[Reconcile] Razorpay fetch failed for ${payment.razorpayOrderId}:`, err.message);
  }
  return null;
}

// Creates a PAID invoice for a captured payment if one does not already exist.
// Used when the subscription is already active (upgrade/renewal) so every
// captured payment still gets a billable receipt. Does not touch the subscription.
async function ensureInvoiceExists(payment, razorpayPaymentId, signature = 'reconciled') {
  const sub = payment.subscription;
  const now = new Date();
  const periodEnd = sub.billingCycle === BillingCycle.MONTHLY
    ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
    : new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

  const existing = await prisma.invoice.findFirst({
    where: { razorpayOrderId: payment.razorpayOrderId },
  });
  if (existing) {
    if (payment.invoiceId !== existing.id) {
      await prisma.paymentTransaction.update({
        where: { id: payment.id },
        data: { invoiceId: existing.id },
      });
    }
    return existing;
  }

  const invoiceNumber = `INV-${Date.now().toString().slice(-8)}-${Math.floor(1000 + Math.random() * 9000)}`;
  const breakdown = computeGstBreakdown(payment.amount);
  const invoice = await prisma.invoice.create({
    data: {
      invoiceNumber,
      subscriptionId: sub.id,
      restaurantSlug: sub.restaurantSlug,
      planName: sub.plan?.name || 'Subscription',
      billingCycle: sub.billingCycle,
      amount: breakdown.base,
      tax: breakdown.tax,
      total: breakdown.total,
      gst: '18%',
      status: InvoiceStatus.PAID,
      billingPeriodStart: now,
      billingPeriodEnd: periodEnd,
      razorpayOrderId: payment.razorpayOrderId,
      razorpayPaymentId: razorpayPaymentId || payment.razorpayPaymentId,
      paidAt: now,
      paymentMethod: 'RAZORPAY',
    },
  });

  await prisma.paymentTransaction.update({
    where: { id: payment.id },
    data: { invoiceId: invoice.id },
  });

  await prisma.subscriptionEvent.create({
    data: {
      subscriptionId: sub.id,
      eventType: SubscriptionEventType.PAYMENT_SUCCESS,
      description: `Payment reconciled & captured: ${razorpayPaymentId || payment.razorpayPaymentId} for ${sub.plan?.name || 'Subscription'} (₹${payment.amount})`,
      metadata: JSON.stringify({
        razorpayPaymentId: razorpayPaymentId || payment.razorpayPaymentId,
        razorpayOrderId: payment.razorpayOrderId,
        amount: payment.amount,
        invoiceNumber,
      }),
    },
  });

  audit.subscription.planPurchased(sub.restaurantSlug, sub.plan?.key, sub.billingCycle);
  return invoice;
}

async function reconcileSinglePayment(payment) {
  const entity = await fetchPaymentEntityFromRazorpay(payment);
  if (!entity) return payment;

  const rzpStatus = (entity.status || '').toLowerCase();
  const mapped = RAZORPAY_STATUS_MAP[rzpStatus];
  if (!mapped) return payment;

  if (mapped.status === payment.status && mapped.paymentState === payment.paymentState) {
    return payment;
  }

  const captured = mapped.paymentState === PaymentState.CAPTURED;
  const updated = await prisma.paymentTransaction.update({
    where: { id: payment.id },
    data: {
      status: mapped.status,
      paymentState: mapped.paymentState,
      ...(captured && entity.id ? { razorpayPaymentId: entity.id } : {}),
      gatewayResponse: JSON.stringify({
        ...safeParseJson(payment.gatewayResponse),
        reconciled_status: rzpStatus,
        reconciled_at: new Date().toISOString(),
      }),
    },
  });

  if (captured) {
    const full = await prisma.paymentTransaction.findUnique({
      where: { id: updated.id },
      include: { subscription: { include: { plan: true } } },
    });
    if (full) {
      const subActive = [SubscriptionState.ACTIVE, SubscriptionState.TRIAL].includes(full.subscription.status);
      let capturedRes;
      if (subActive) {
        const invoice = await ensureInvoiceExists(full, entity.id || payment.razorpayPaymentId);
        capturedRes = { payment: updated, invoice, subscription: full.subscription };
      } else {
        capturedRes = await capturePaymentAndActivate(full, entity.id || payment.razorpayPaymentId, 'reconciled');
      }
      if (capturedRes && !capturedRes.alreadyProcessed) {
        await sendPaymentReceiptEmail(capturedRes.payment, capturedRes.invoice, capturedRes.subscription);
      }
    }
  }

  return updated;
}

// Backfills a receipt invoice + email for payments that were captured before the
// invoice-creation fix (e.g. stuck PENDING payments reconciled later).
async function backfillInvoiceForCapturedPayment(payment) {
  const full = await prisma.paymentTransaction.findUnique({
    where: { id: payment.id },
    include: { subscription: { include: { plan: true } } },
  });
  if (!full) return payment;

  const invoice = await ensureInvoiceExists(full, full.razorpayPaymentId);
  await sendPaymentReceiptEmail(full, invoice, full.subscription);
  return payment;
}

export async function reconcilePaymentHistory(slug) {
  const sub = await prisma.subscription.findUnique({
    where: { restaurantSlug: slug },
    select: { id: true },
  });
  if (!sub) return [];

  const payments = await prisma.paymentTransaction.findMany({
    where: { subscriptionId: sub.id },
    orderBy: { createdAt: 'desc' },
  });

  const FINAL_STATES = new Set([
    PaymentState.CAPTURED, PaymentState.FAILED, PaymentState.REFUNDED,
    PaymentState.PARTIAL_REFUND, PaymentState.CANCELLED,
  ]);

  const reconciled = [];
  for (const payment of payments) {
    if (FINAL_STATES.has(payment.paymentState)) {
      if (payment.paymentState === PaymentState.CAPTURED && !payment.invoiceId) {
        try {
          reconciled.push(await backfillInvoiceForCapturedPayment(payment));
          continue;
        } catch (err) {
          console.error(`[Reconcile] Backfill failed for payment ${payment.id}:`, err.message);
          reconciled.push(payment);
          continue;
        }
      }
      reconciled.push(payment);
      continue;
    }
    try {
      reconciled.push(await reconcileSinglePayment(payment));
    } catch (err) {
      console.error(`[Reconcile] Failed for payment ${payment.id}:`, err.message);
      reconciled.push(payment);
    }
  }
  return reconciled;
}

// ── Process Refund ─────────────────────────────────────────────────────────

export async function processRefund(razorpayPaymentId, amount = null) {
  const razorpay = getRazorpay();
  if (!razorpay) throw new Error('Razorpay is not configured');

  const payment = await prisma.paymentTransaction.findFirst({
    where: { razorpayPaymentId },
    include: { subscription: true },
  });
  if (!payment) throw new Error('Payment transaction not found');
  if (payment.paymentState !== PaymentState.CAPTURED) throw new Error('Only captured payments can be refunded');

  const refundAmount = amount || payment.amount;
  const refund = await razorpay.payments.refund(razorpayPaymentId, {
    amount: Math.round(refundAmount * 100),
  });

  const newState = refundAmount < payment.amount ? PaymentState.PARTIAL_REFUND : PaymentState.REFUNDED;

  await prisma.$transaction(async (txPrisma) => {
    await txPrisma.paymentTransaction.update({
      where: { id: payment.id },
      data: {
        paymentState: newState,
        status: newState === PaymentState.REFUNDED ? PaymentStatus.REFUNDED : PaymentStatus.PENDING,
        gatewayResponse: JSON.stringify({
          ...JSON.parse(payment.gatewayResponse || '{}'),
          refund: refund,
        }),
      },
    });

    await txPrisma.subscriptionEvent.create({
      data: {
        subscriptionId: payment.subscriptionId,
        eventType: SubscriptionEventType.PAYMENT_REFUNDED,
        description: `Refund processed: ₹${refundAmount} for ${razorpayPaymentId}`,
        metadata: JSON.stringify({ refundId: refund.id, amount: refundAmount, razorpayPaymentId }),
      },
    });
  });

  audit.subscription.paymentRecorded(payment.subscription?.restaurantSlug, payment.id, refundAmount, 'REFUNDED');
  return { success: true, refundId: refund.id, amount: refundAmount, state: newState };
}

// ── Get Payment Status ──────────────────────────────────────────────────────

export async function getPaymentByOrderId(razorpayOrderId) {
  return prisma.paymentTransaction.findFirst({
    where: { razorpayOrderId },
    include: { subscription: { include: { plan: true } } },
  });
}

export async function getPaymentById(id) {
  return prisma.paymentTransaction.findUnique({
    where: { id },
    include: { subscription: { include: { plan: true } }, invoice: true },
  });
}
