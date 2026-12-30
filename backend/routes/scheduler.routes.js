import { Router } from 'express';
import { processDailyExpirations, processDailyReminders } from '../services/subscriptionScheduler.js';

const router = Router();

// Internal scheduler endpoint — called by cron job or timer
// In production, protect this with a secret token or internal network only

router.post('/process-expirations', async (req, res) => {
  try {
    const results = await processDailyExpirations();
    res.json({ success: true, results });
  } catch (err) {
    console.error('[Scheduler] process-expirations error:', err.message);
    res.status(500).json({ error: 'Failed to process expirations' });
  }
});

router.post('/process-reminders', async (req, res) => {
  try {
    const results = await processDailyReminders();
    res.json({ success: true, results });
  } catch (err) {
    console.error('[Scheduler] process-reminders error:', err.message);
    res.status(500).json({ error: 'Failed to process reminders' });
  }
});

router.post('/run-all', async (req, res) => {
  try {
    const expiryResults = await processDailyExpirations();
    const reminderResults = await processDailyReminders();
    res.json({ success: true, expirations: expiryResults, reminders: reminderResults });
  } catch (err) {
    console.error('[Scheduler] run-all error:', err.message);
    res.status(500).json({ error: 'Failed to run all scheduled tasks' });
  }
});

export default router;
