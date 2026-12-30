import { logEvent } from './auditLog.js';

const THRESHOLDS = {
  FAILED_LOGIN: 5,
  PERMISSION_DENIED: 10,
  INVALID_TOKEN: 10,
  IDOR_ATTEMPT: 5,
  SQL_INJECTION: 3,
  XSS_ATTEMPT: 3,
};

const COUNTERS = new Map();
const WINDOW_MS = 15 * 60 * 1000;

function getCounter(key) {
  const now = Date.now();
  const entry = COUNTERS.get(key);
  if (!entry || now - entry.resetAt > WINDOW_MS) {
    COUNTERS.set(key, { count: 0, resetAt: now });
    return COUNTERS.get(key);
  }
  return entry;
}

function incrementAndCheck(key, threshold, alertAction) {
  const counter = getCounter(key);
  counter.count += 1;
  if (counter.count >= threshold) {
    logEvent('CRITICAL', 'security_alert', alertAction, {
      key,
      count: counter.count,
      threshold,
      windowMs: WINDOW_MS,
    });
    COUNTERS.delete(key);
    return true;
  }
  return false;
}

export function trackFailedLogin(identifier, ip) {
  incrementAndCheck(`failed_login:${identifier}`, THRESHOLDS.FAILED_LOGIN, 'repeated_failed_logins');
}

export function trackPermissionDenied(userId, endpoint, ip) {
  incrementAndCheck(`permission_denied:${userId}`, THRESHOLDS.PERMISSION_DENIED, 'repeated_permission_failures');
}

export function trackInvalidToken(ip) {
  incrementAndCheck(`invalid_token:${ip}`, THRESHOLDS.INVALID_TOKEN, 'repeated_invalid_tokens');
}

export function trackIDORAttempt(userId, ip) {
  incrementAndCheck(`idor:${userId}`, THRESHOLDS.IDOR_ATTEMPT, 'repeated_idor_attempts');
}

export function trackSQLInjectionAttempt(ip) {
  incrementAndCheck(`sql_injection:${ip}`, THRESHOLDS.SQL_INJECTION, 'repeated_sql_injection_attempts');
}

export function trackXSSAttempt(ip) {
  incrementAndCheck(`xss:${ip}`, THRESHOLDS.XSS_ATTEMPT, 'repeated_xss_attempts');
}

export function getSecurityCounters() {
  return Array.from(COUNTERS.entries()).map(([key, entry]) => ({
    key,
    count: entry.count,
    resetAt: entry.resetAt,
    remainingMs: entry.resetAt + WINDOW_MS - Date.now(),
  }));
}
