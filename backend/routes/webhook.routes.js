import { Router } from 'express';
import { processWebhook } from '../services/webhookService.js';

const router = Router();

router.post('/razorpay', async (req, res) => {
  try {
    const rawBody = req.body instanceof Buffer ? req.body.toString() : JSON.stringify(req.body);
    const signature = req.headers['x-razorpay-signature'];
    const result = await processWebhook(rawBody, signature);

    if (result.error && !result.processed) {
      return res.status(400).json({ success: false, error: result.error });
    }

    return res.status(200).json({ success: true, processed: result.processed });
  } catch (err) {
    console.error('[Webhook] Error:', err.message);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

export default router;
