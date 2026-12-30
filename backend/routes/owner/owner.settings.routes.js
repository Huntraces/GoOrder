import { Router } from 'express';
import prisma from '../../db/index.js';
import { authenticateOwner } from '../../middleware/ownerAuth.js';
import { requireStepUpToken } from '../../middleware/ownerStepUp.js';
import { logOwnerAction } from '../../services/ownerAuditLog.js';
import { sendCriticalActionAlert } from '../../services/ownerNotification.js';
import { verifyEmailConfig, sendOTPEmail } from '../../services/emailService.js';
import { parseUserAgent } from '../../utils/uaParser.js';

const router = Router();

router.get('/', authenticateOwner, async (req, res) => {
  try {
    const settings = await prisma.platformSettings.findUnique({ where: { id: 1 } });
    const smtpStatus = await verifyEmailConfig();

    res.json({
      success: true,
      settings: settings || {
        platformName: 'GoOrder SaaS Platform',
        supportEmail: 'chef@goorder.in',
        trialDays: 14,
        maintenanceMode: false,
        maintenanceMsg: 'GoOrder Platform undergoing scheduled maintenance.',
        isPaymentsFrozen: false,
        isSubscriptionsFrozen: false,
      },
      smtpStatus,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch platform settings' });
  }
});

// Update settings — CRITICAL: requires step-up token
router.put('/', authenticateOwner, requireStepUpToken, async (req, res) => {
  const { platformName, supportEmail, companyName, trialDays, maintenanceMode, maintenanceMsg, globalNotice, reason } = req.body;
  const { os, browser, device } = parseUserAgent(req.headers['user-agent'] || '');

  try {
    const before = await prisma.platformSettings.findUnique({ where: { id: 1 } });

    const updateData = {};
    if (platformName !== undefined)   updateData.platformName = platformName;
    if (supportEmail !== undefined)   updateData.supportEmail = supportEmail;
    if (companyName !== undefined)    updateData.companyName = companyName;
    if (trialDays !== undefined)      updateData.trialDays = Number(trialDays);
    if (maintenanceMode !== undefined) updateData.maintenanceMode = Boolean(maintenanceMode);
    if (maintenanceMsg !== undefined)  updateData.maintenanceMsg = maintenanceMsg;
    if (globalNotice !== undefined)    updateData.globalNotice = globalNotice;

    const settings = await prisma.platformSettings.upsert({
      where: { id: 1 },
      update: updateData,
      create: { id: 1, ...updateData }
    });

    await logOwnerAction('PLATFORM_SETTINGS_UPDATED', 'settings', 'CRITICAL', updateData, req, {
      ownerId: req.owner.id, sessionId: req.ownerSession.id,
      targetResource: 'platform:settings',
      beforeValue: before,
      afterValue: settings,
      reason: reason || null,
      device, browser, os,
    });

    sendCriticalActionAlert({
      action: 'Platform Settings Updated',
      timestamp: new Date().toISOString(),
      ipAddress: req.ip, device, browser, os,
      targetResource: 'platform:settings',
    }).catch(() => {});

    res.json({ success: true, settings });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

// ── Test SMTP / Send test email ────────────────────────────────────────────

router.post('/test-email', authenticateOwner, async (req, res) => {
  const { toEmail } = req.body;
  if (!toEmail) return res.status(400).json({ error: 'Recipient email is required' });

  const testOtp = '888888';
  try {
    const result = await sendOTPEmail(toEmail, testOtp);
    if (result) {
      await logOwnerAction('TEST_EMAIL_SENT', 'settings', 'INFO', { to: toEmail }, req);
      res.json({ success: true, message: `Test email sent to ${toEmail}` });
    } else {
      res.status(500).json({
        success: false,
        error: 'Failed to send email. Check SMTP configuration (SMTP_HOST, SMTP_USER, SMTP_PASS). For Gmail, use an App Password at https://myaccount.google.com/apppasswords',
      });
    }
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
