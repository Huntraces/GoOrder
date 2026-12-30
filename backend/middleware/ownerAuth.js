import prisma from '../db/index.js';
import { verifyOwnerToken } from '../services/ownerAuthService.js';
import { logOwnerAction } from '../services/ownerAuditLog.js';
import { verifyClientIpLocation } from '../services/locationGuard.js';

/**
 * Middleware: Verify Dedicated Owner JWT, Inactivity Timeout, & Browser Session Binding
 */
export async function authenticateOwner(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    logOwnerAction('UNAUTHORIZED_ACCESS_ATTEMPT', 'security', 'WARN', { endpoint: req.originalUrl }, req);
    return res.status(401).json({ error: 'Platform Owner Authorization required' });
  }

  const token = authHeader.split(' ')[1];
  const decoded = verifyOwnerToken(token);

  if (!decoded || decoded.role !== 'platform_owner' || !decoded.sub || !decoded.sessionId) {
    logOwnerAction('INVALID_OWNER_TOKEN', 'security', 'WARN', { endpoint: req.originalUrl }, req);
    return res.status(401).json({ error: 'Invalid or expired Platform Owner token' });
  }

  try {
    // Verify session exists and is NOT revoked (Single Active Session rule)
    const session = await prisma.ownerSession.findUnique({
      where: { id: decoded.sessionId }
    });

    if (!session || session.revoked || new Date() > session.expiresAt) {
      logOwnerAction('REVOKED_SESSION_ATTEMPT', 'security', 'WARN', { sessionId: decoded.sessionId }, req);
      return res.status(401).json({ error: 'Session has been revoked or expired. Please sign in again.' });
    }

    // 1. Idle Timeout (15 minutes) check
    const now = new Date();
    const idleLimitMs = 15 * 60 * 1000;
    if (now - new Date(session.lastActiveAt) > idleLimitMs) {
      await prisma.ownerSession.update({
        where: { id: session.id },
        data: { revoked: true }
      });
      logOwnerAction('SESSION_IDLE_TIMEOUT', 'security', 'WARN', { sessionId: session.id }, req);
      return res.status(401).json({ error: 'Session expired due to 15 minutes of inactivity.' });
    }

    // 2. Telemetry and Device Binding validation
    const headerDeviceId = req.headers['x-device-id'] || '';
    const headerBrowser = req.headers['x-browser'] || '';
    const headerOs = req.headers['x-os'] || '';

    // If client sends telemetry, we validate it matches the session binding
    if (headerDeviceId && session.deviceId && session.deviceId !== 'Unknown') {
      const bindingMatches =
        session.deviceId === headerDeviceId &&
        (!headerBrowser || session.browser === 'Unknown' || session.browser === headerBrowser) &&
        (!headerOs || session.os === 'Unknown' || session.os === headerOs);

      if (!bindingMatches) {
        // Critical breach: terminate session immediately
        await prisma.ownerSession.update({
          where: { id: session.id },
          data: { revoked: true }
        });
        logOwnerAction('SESSION_HIJACK_SUSPECTED', 'security', 'CRITICAL', {
          sessionId: session.id,
          expected: { deviceId: session.deviceId, os: session.os, browser: session.browser },
          received: { deviceId: headerDeviceId, os: headerOs, browser: headerBrowser }
        }, req);
        return res.status(401).json({ error: 'Security breach suspected: session fingerprint modified. Re-authentication required.' });
      }
    }

    // Update last active timestamp
    await prisma.ownerSession.update({
      where: { id: session.id },
      data: { lastActiveAt: now }
    });

    const owner = await prisma.platformOwner.findUnique({
      where: { id: decoded.sub }
    });

    if (!owner) {
      return res.status(401).json({ error: 'Owner record not found' });
    }

    req.owner = owner;
    req.ownerSession = session;
    next();
  } catch (err) {
    console.error('[OWNER AUTH ERROR]', err?.message || err);
    res.status(500).json({ error: 'Internal server error in owner verification' });
  }
}

/**
 * Middleware: Check IP allowlist & Platform Emergency Lockdown & Location reputation rules
 */
export async function checkOwnerAccessGuard(req, res, next) {
  try {
    const ip = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';

    // 1. IP Allowlist checks
    const allowedIps = await prisma.ipAllowlist.findMany({ where: { isAllowed: true } });
    if (allowedIps.length > 0) {
      const cleanIp = ip.trim().replace(/^::ffff:/, '');
      const isIpPermitted = allowedIps.some(item => item.ipAddress === cleanIp || item.ipAddress === '127.0.0.1');
      if (!isIpPermitted) {
        logOwnerAction('IP_ALLOWLIST_BLOCKED', 'security', 'WARN', { ip: cleanIp }, req);
        return res.status(403).json({ error: 'Access denied: IP address is not permitted' });
      }
    }

    // 2. Location reputation guard
    const rep = await verifyClientIpLocation(ip);
    if (!rep.allowed) {
      logOwnerAction('LOCATION_GUARD_BLOCKED', 'security', 'WARN', { ip, reason: rep.reason }, req);
      return res.status(403).json({ error: rep.reason });
    }

    next();
  } catch (err) {
    next();
  }
}
