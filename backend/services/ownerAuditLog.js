import prisma from '../db/index.js';
import { parseUserAgent } from '../utils/uaParser.js';

/**
 * Dedicated, immutable audit logger for the Platform Owner Control Center.
 * Stores each entry as an append-only row in platform_audit_logs.
 * Logs can NEVER be edited or deleted — no update/delete exposed.
 *
 * @param {string} action        - Machine-readable action identifier (e.g. 'DELETE_RESTAURANT')
 * @param {string} category      - Category: 'auth', 'security', 'restaurant', 'subscription', 'settings', 'emergency'
 * @param {string} level         - 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL'
 * @param {object} details       - Arbitrary JSON data
 * @param {object} req           - Express request object for IP / UA extraction
 * @param {object} opts          - Extra structured audit fields
 */
export async function logOwnerAction(action, category, level = 'INFO', details = {}, req = null, opts = {}) {
  const ipAddress = req?.ip || req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() || '127.0.0.1';
  const uaString  = req?.headers?.['user-agent'] || 'ChefControlCenter/1.0';
  const { os, browser, device } = parseUserAgent(uaString);

  const entry = {
    action,
    category,
    level,
    details: JSON.stringify(details),
    ipAddress,
    userAgent: uaString,
    device,
    browser,
    os,
    ownerId:        opts.ownerId        ?? req?.owner?.id   ?? null,
    sessionId:      opts.sessionId      ?? req?.ownerSession?.id ?? null,
    targetResource: opts.targetResource ?? null,
    beforeValue:    opts.beforeValue    !== undefined ? JSON.stringify(opts.beforeValue) : null,
    afterValue:     opts.afterValue     !== undefined ? JSON.stringify(opts.afterValue)  : null,
    reason:         opts.reason         ?? null,
    result:         opts.result         ?? 'SUCCESS',
  };

  try {
    await prisma.platformAuditLog.create({ data: entry });
    console.log(`[CHEF AUDIT] [${level}] ${category}:${action}`, { ip: ipAddress, ...details });
  } catch (err) {
    // Never let an audit log failure crash the main flow — but always surface the error
    console.error('[CHEF AUDIT FAIL] Could not write to audit log database:', err?.message || err);
  }
}
