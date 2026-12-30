import { Router } from 'express';
import prisma from '../../db/index.js';
import { authenticateOwner } from '../../middleware/ownerAuth.js';
import { requireStepUpToken } from '../../middleware/ownerStepUp.js';
import { logOwnerAction } from '../../services/ownerAuditLog.js';
import { sendCriticalActionAlert } from '../../services/ownerNotification.js';
import { parseUserAgent } from '../../utils/uaParser.js';

const router = Router();

// Read all flags
router.get('/', authenticateOwner, async (req, res) => {
  try {
    const flags = await prisma.featureFlag.findMany({ orderBy: { category: 'asc' } });
    res.json({ success: true, flags });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch feature flags' });
  }
});

// Toggle flag — CRITICAL: requires step-up token
router.put('/:key', authenticateOwner, requireStepUpToken, async (req, res) => {
  const { key } = req.params;
  const { isEnabled, reason } = req.body;
  const { os, browser, device } = parseUserAgent(req.headers['user-agent'] || '');

  try {
    const existing = await prisma.featureFlag.findUnique({ where: { key } });
    const flag = await prisma.featureFlag.update({
      where: { key },
      data: { isEnabled: Boolean(isEnabled) }
    });

    await logOwnerAction('FEATURE_FLAG_TOGGLED', 'feature_flags', 'CRITICAL', { key, isEnabled: flag.isEnabled }, req, {
      ownerId: req.owner.id, sessionId: req.ownerSession.id,
      targetResource: `flag:${key}`,
      beforeValue: { isEnabled: existing?.isEnabled },
      afterValue: { isEnabled: flag.isEnabled },
      reason: reason || null,
      device, browser, os,
    });

    sendCriticalActionAlert({
      action: `Feature Flag ${flag.isEnabled ? 'ENABLED' : 'DISABLED'}: ${key}`,
      timestamp: new Date().toISOString(),
      ipAddress: req.ip, device, browser, os,
      targetResource: `flag:${key}`,
    }).catch(() => {});

    res.json({ success: true, flag });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update feature flag' });
  }
});

// Create flag — CRITICAL: requires step-up token
router.post('/', authenticateOwner, requireStepUpToken, async (req, res) => {
  const { key, name, description, category, isEnabled } = req.body;
  if (!key || !name) return res.status(400).json({ error: 'Key and name are required' });
  const { os, browser, device } = parseUserAgent(req.headers['user-agent'] || '');

  try {
    const flag = await prisma.featureFlag.create({
      data: {
        key: key.toLowerCase().replace(/\s+/g, '_'),
        name,
        description,
        category: category || 'core',
        isEnabled: isEnabled !== undefined ? Boolean(isEnabled) : true,
      }
    });

    await logOwnerAction('FEATURE_FLAG_CREATED', 'feature_flags', 'CRITICAL', { key: flag.key }, req, {
      ownerId: req.owner.id, sessionId: req.ownerSession.id,
      targetResource: `flag:${flag.key}`,
      afterValue: flag,
      device, browser, os,
    });

    sendCriticalActionAlert({
      action: `Feature Flag Created: ${flag.key}`,
      timestamp: new Date().toISOString(),
      ipAddress: req.ip, device, browser, os,
      targetResource: `flag:${flag.key}`,
    }).catch(() => {});

    res.json({ success: true, flag });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create feature flag' });
  }
});

export default router;
