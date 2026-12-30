import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOG_DIR = path.join(__dirname, '..', 'logs');

const SENSITIVE_FIELDS = new Set([
  'password', 'passwordHash', 'salt', 'otp', 'token', 'credential',
  'razorpay_signature', 'razorpay_payment_id', 'razorpay_order_id',
  'refreshToken', 'jwt', 'secret', 'apiKey', 'cardNumber', 'cvv',
]);

if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

function getLogFilePath(type) {
  const date = new Date().toISOString().split('T')[0];
  return path.join(LOG_DIR, `${type}-${date}.log`);
}

function sanitizeForLog(data) {
  if (!data || typeof data !== 'object') return data;
  const sanitized = Array.isArray(data) ? [...data] : { ...data };
  for (const key of Object.keys(sanitized)) {
    if (SENSITIVE_FIELDS.has(key.toLowerCase())) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
      sanitized[key] = sanitizeForLog(sanitized[key]);
    }
  }
  return sanitized;
}

export function logEvent(level, category, action, details = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    category,
    action,
    details: sanitizeForLog(details),
  };

  const logLine = JSON.stringify(entry) + '\n';
  const logFile = getLogFilePath(category);

  try {
    fs.appendFileSync(logFile, logLine);
  } catch (err) {
    console.error(`[AuditLog] Failed to write to ${logFile}:`, err.message);
  }

  if (level === 'ERROR' || level === 'WARN') {
    const prefix = level === 'ERROR' ? '[AUDIT-ERROR]' : '[AUDIT-WARN]';
    console.log(`${prefix} ${category}:${action}`, JSON.stringify(sanitizeForLog(details)));
  }

  return entry;
}

export const audit = {
  auth: {
    loginSuccess: (userId, email, role, req) =>
      logEvent('INFO', 'auth', 'login_success', {
        userId, email, role,
        ip: req?.ip, userAgent: req?.headers?.['user-agent'],
      }),
    loginFailure: (email, reason, req) =>
      logEvent('WARN', 'auth', 'login_failure', {
        email, reason,
        ip: req?.ip, userAgent: req?.headers?.['user-agent'],
      }),
    logout: (userId, req) =>
      logEvent('INFO', 'auth', 'logout', {
        userId, ip: req?.ip,
      }),
    otpSent: (email) =>
      logEvent('INFO', 'auth', 'otp_sent', { email }),
    otpVerified: (email) =>
      logEvent('INFO', 'auth', 'otp_verified', { email }),
    accountLocked: (identifier, req) =>
      logEvent('WARN', 'auth', 'account_locked', {
        identifier, ip: req?.ip,
      }),
    accountUnlocked: (identifier) =>
      logEvent('INFO', 'auth', 'account_unlocked', { identifier }),
    tokenRefreshed: (userId) =>
      logEvent('INFO', 'auth', 'token_refreshed', { userId }),
    passwordReset: (userId, email) =>
      logEvent('INFO', 'auth', 'password_reset', { userId, email }),
  },

  authz: {
    denied: (userId, role, requiredRoles, endpoint, req) =>
      logEvent('WARN', 'authorization', 'access_denied', {
        userId, role, requiredRoles, endpoint,
        method: req?.method, ip: req?.ip,
      }),
    idorBlocked: (userId, slug, targetId, endpoint, req) =>
      logEvent('WARN', 'authorization', 'idor_blocked', {
        userId, slug, targetId, endpoint,
        method: req?.method, ip: req?.ip,
      }),
  },

  security: {
    sqlInjection: (endpoint, ip) =>
      logEvent('WARN', 'security', 'sql_injection_attempt', { endpoint, ip }),
    xssAttempt: (endpoint, ip) =>
      logEvent('WARN', 'security', 'xss_attempt', { endpoint, ip }),
    invalidToken: (endpoint, ip) =>
      logEvent('WARN', 'security', 'invalid_token', { endpoint, ip }),
    rateLimitTriggered: (endpoint, ip) =>
      logEvent('WARN', 'security', 'rate_limit_triggered', { endpoint, ip }),
    blockedRequest: (endpoint, reason, ip) =>
      logEvent('WARN', 'security', 'blocked_request', { endpoint, reason, ip }),
    massAssignment: (endpoint, fields, ip) =>
      logEvent('WARN', 'security', 'mass_assignment_attempt', { endpoint, fields, ip }),
    pathTraversal: (endpoint, ip) =>
      logEvent('WARN', 'security', 'path_traversal_attempt', { endpoint, ip }),
  },

  restaurant: {
    created: (slug, userId) =>
      logEvent('INFO', 'restaurant', 'created', { slug, userId }),
    settingsChanged: (slug, changedFields, userId) =>
      logEvent('INFO', 'restaurant', 'settings_changed', { slug, changedFields, userId }),
    templateUpdated: (slug, userId) =>
      logEvent('INFO', 'restaurant', 'template_updated', { slug, userId }),
  },

  menu: {
    created: (slug, itemId, name, userId) =>
      logEvent('INFO', 'menu', 'item_created', { slug, itemId, name, userId }),
    updated: (slug, itemId, userId) =>
      logEvent('INFO', 'menu', 'item_updated', { slug, itemId, userId }),
    deleted: (slug, itemId, userId) =>
      logEvent('INFO', 'menu', 'item_deleted', { slug, itemId, userId }),
  },

  tables: {
    created: (slug, tableId, name, userId) =>
      logEvent('INFO', 'tables', 'created', { slug, tableId, name, userId }),
    deleted: (slug, tableId, userId) =>
      logEvent('INFO', 'tables', 'deleted', { slug, tableId, userId }),
    qrRegenerated: (slug, tableId, version, userId) =>
      logEvent('INFO', 'tables', 'qr_regenerated', { slug, tableId, version, userId }),
    qrInvalid: (slug, tableId, ip) =>
      logEvent('WARN', 'tables', 'qr_invalid', { slug, tableId, ip }),
  },

  orders: {
    created: (orderId, slug, total, userId) =>
      logEvent('INFO', 'orders', 'created', { orderId, slug, total, userId }),
    cancelled: (orderId, slug, userId) =>
      logEvent('INFO', 'orders', 'cancelled', { orderId, slug, userId }),
    completed: (orderId, slug) =>
      logEvent('INFO', 'orders', 'completed', { orderId, slug }),
    statusChanged: (orderId, fromStatus, toStatus, userId) =>
      logEvent('INFO', 'orders', 'status_changed', { orderId, fromStatus, toStatus, userId }),
  },

  payment: {
    created: (orderId, amount, userId) =>
      logEvent('INFO', 'payment', 'order_created', { orderId, amount, userId }),
    success: (orderId, paymentId, userId) =>
      logEvent('INFO', 'payment', 'payment_success', { orderId, paymentId, userId }),
    failed: (orderId, reason, userId) =>
      logEvent('WARN', 'payment', 'payment_failed', { orderId, reason, userId }),
  },

  subscription: {
    planCreated: (planKey, planName, userId) =>
      logEvent('INFO', 'subscription', 'plan_created', { planKey, planName, userId }),
    planUpdated: (planKey, planName, changedFields, userId) =>
      logEvent('INFO', 'subscription', 'plan_updated', { planKey, planName, changedFields, userId }),
    planDeactivated: (planKey, planName, userId) =>
      logEvent('INFO', 'subscription', 'plan_deactivated', { planKey, planName, userId }),
    subscriptionCreated: (slug, planKey, billingCycle, userId) =>
      logEvent('INFO', 'subscription', 'subscription_created', { slug, planKey, billingCycle, userId }),
    subscriptionUpdated: (slug, changedFields, userId) =>
      logEvent('INFO', 'subscription', 'subscription_updated', { slug, changedFields, userId }),
    subscriptionCanceled: (slug, reason, userId) =>
      logEvent('INFO', 'subscription', 'subscription_canceled', { slug, reason, userId }),
    subscriptionExpired: (slug) =>
      logEvent('WARN', 'subscription', 'subscription_expired', { slug }),
    trialStarted: (slug, trialType) =>
      logEvent('INFO', 'subscription', 'trial_started', { slug, trialType }),
    trialBlocked: (slug, reason) =>
      logEvent('WARN', 'subscription', 'trial_blocked', { slug, reason }),
    duplicateTrial: (slug, matches) =>
      logEvent('WARN', 'subscription', 'duplicate_trial_attempt', { slug, matches }),
    planPurchased: (slug, planKey, billingCycle) =>
      logEvent('INFO', 'subscription', 'plan_purchased', { slug, planKey, billingCycle }),
    restrictionEnabled: (slug, userId) =>
      logEvent('WARN', 'subscription', 'restriction_enabled', { slug, userId }),
    restrictionRemoved: (slug, userId) =>
      logEvent('INFO', 'subscription', 'restriction_removed', { slug, userId }),
    deletionScheduled: (slug, deletionDate) =>
      logEvent('WARN', 'subscription', 'deletion_scheduled', { slug, deletionDate }),
    deletionCancelled: (slug) =>
      logEvent('INFO', 'subscription', 'deletion_cancelled', { slug }),
    restaurantRestored: (slug, userId) =>
      logEvent('INFO', 'subscription', 'restaurant_restored', { slug, userId }),
    paymentRecorded: (slug, transactionId, amount, status) =>
      logEvent('INFO', 'subscription', 'payment_recorded', { slug, transactionId, amount, status }),
    invoiceGenerated: (slug, invoiceNumber, amount) =>
      logEvent('INFO', 'subscription', 'invoice_generated', { slug, invoiceNumber, amount }),
  },

  delivery: {
    assigned: (orderId, executiveId, userId) =>
      logEvent('INFO', 'delivery', 'assigned', { orderId, executiveId, userId }),
    statusChanged: (orderId, status, userId) =>
      logEvent('INFO', 'delivery', 'status_changed', { orderId, status, userId }),
    locationUpdated: (executiveId, lat, lng) =>
      logEvent('INFO', 'delivery', 'location_updated', { executiveId, lat, lng }),
  },
};

export function getAuditLog(category, date) {
  const logFile = getLogFilePath(category || 'auth');
  try {
    const content = fs.readFileSync(logFile, 'utf-8');
    return content.split('\n').filter(Boolean).map(line => {
      try { return JSON.parse(line); } catch { return null; }
    }).filter(Boolean);
  } catch {
    return [];
  }
}

export function getAuditLogsForDate(dateStr) {
  const logs = [];
  const categories = ['auth', 'authorization', 'security', 'restaurant', 'menu', 'tables', 'orders', 'payment', 'delivery', 'subscription'];
  for (const category of categories) {
    const file = getLogFilePath(category);
    if (fs.existsSync(file)) {
      const content = fs.readFileSync(file, 'utf-8');
      const entries = content.split('\n').filter(Boolean).map(line => {
        try { return JSON.parse(line); } catch { return null; }
      }).filter(Boolean);
      logs.push(...entries);
    }
  }
  return logs.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
}
