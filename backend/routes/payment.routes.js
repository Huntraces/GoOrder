import { Router } from 'express';
import { body } from 'express-validator';
import Razorpay from 'razorpay';
import crypto from 'crypto';
import prisma from '../db/index.js';
import { handleValidationErrors } from '../middleware/validate.js';
import { paymentRateLimit } from '../middleware/security.js';
import { authenticate } from '../middleware/auth.js';
import * as paymentService from '../services/paymentService.js';
import * as subscriptionService from '../services/subscriptionService.js';
import { audit } from '../services/auditLog.js';

let razorpay;
if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
  razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
}

const router = Router();

// Simple order creation — used by public "Pay Now" (no auth, just creates Razorpay order)
router.post('/create-order', paymentRateLimit, authenticate, [
  body('amount').isFloat({ min: 1 }).withMessage('Amount must be a positive number'),
  body('currency').optional().trim().isLength({ min: 3, max: 3 }).withMessage('Currency must be a 3-letter code'),
  body('planId').optional({ values: 'null' }).isInt({ min: 1 }).withMessage('Plan ID must be a positive integer').toInt(),
  body('billingCycle').optional().isIn(['MONTHLY', 'ANNUAL']).withMessage('Billing cycle must be MONTHLY or ANNUAL'),
  handleValidationErrors,
], async (req, res) => {
  try {
    if (!razorpay) {
      return res.status(500).json({ error: 'Razorpay is not configured on the server.' });
    }

    const { amount, currency = 'INR', planId, billingCycle } = req.body;
    const slug = req.user?.rsl || null;

    // If planId is provided, use the full payment service flow (authenticated)
    if (planId && slug) {
      const result = await paymentService.createPaymentOrder(slug, planId, billingCycle || 'MONTHLY', null);
      return res.status(200).json({
        order_id: result.order_id,
        amount: result.amount,
        currency: 'INR',
      });
    }

    // Legacy/simple flow: just create a Razorpay order (no DB records)
    const options = {
      amount: Number(amount),
      currency,
      receipt: `rcpt_${Date.now()}`,
      notes: { source: 'public_pricing' },
    };

    const order = await razorpay.orders.create(options);
    res.status(200).json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
    });
  } catch (error) {
    const errMsg = error?.error?.description || error?.message || 'Failed to create order.';
    console.error('[Razorpay Create Order Error]:', error);
    res.status(500).json({ error: errMsg });
  }
});

// Verify payment — used by both public "Pay Now" and authenticated flows
router.post('/verify-payment', paymentRateLimit, authenticate, [
  body('razorpay_payment_id').notEmpty().withMessage('Payment ID is required'),
  body('razorpay_order_id').notEmpty().withMessage('Order ID is required'),
  body('razorpay_signature').notEmpty().withMessage('Signature is required'),
  handleValidationErrors,
], async (req, res) => {
  const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = req.body;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;

  try {
    // First try the full activation flow (checks if we have a PaymentTransaction record)
    const result = await paymentService.verifyPaymentAndActivate(
      razorpay_order_id, razorpay_payment_id, razorpay_signature,
    );
    if (result.success) {
      return res.status(200).json({
        success: true, message: 'Payment verified and subscription activated.',
        subscription: result.subscription,
      });
    }
  } catch (err) {
    // Full flow failed — try simple signature verification (legacy public flow)
    if (!key_secret) {
      return res.status(500).json({ error: 'Razorpay secret key not found.' });
    }

    const hmac = crypto.createHmac('sha256', key_secret);
    hmac.update(razorpay_order_id + '|' + razorpay_payment_id);
    const generated_signature = hmac.digest('hex');

    if (generated_signature === razorpay_signature) {
      audit.payment.success(razorpay_order_id, razorpay_payment_id, req.user?.sub);
      return res.status(200).json({ success: true, message: 'Payment verified successfully.' });
    }

    audit.payment.failed(razorpay_order_id, 'invalid_signature', req.user?.sub);
    return res.status(400).json({ success: false, error: 'Invalid signature.' });
  }
});

router.post('/cancel-pending', authenticate, async (req, res) => {
  try {
    const slug = req.user?.rsl;
    if (!slug) return res.status(400).json({ error: 'No restaurant associated' });
    const sub = await prisma.subscription.findUnique({ where: { restaurantSlug: slug } });
    if (!sub) return res.status(404).json({ error: 'Subscription not found' });
    const result = await paymentService.cancelPendingPayment(sub.id);
    res.json({ success: true, ...result });
  } catch (err) {
    console.error('[Payment] Cancel pending error:', err.message);
    res.status(500).json({ error: 'Failed to cancel pending payment' });
  }
});

export default router;
