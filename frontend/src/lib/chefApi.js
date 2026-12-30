import { API_BASE } from './config';

// ─── Token helpers ────────────────────────────────────────────────────────────

function getOwnerToken() {
  return localStorage.getItem('chef_session_token') || '';
}

function getTelemetryHeaders() {
  let deviceId = localStorage.getItem('owner_device_id');
  if (!deviceId) {
    deviceId = 'dev-' + Math.random().toString(36).substring(2) + Date.now().toString(36);
    localStorage.setItem('owner_device_id', deviceId);
  }
  const screenResolution = typeof window !== 'undefined' ? `${window.screen.width}x${window.screen.height}` : '1920x1080';
  const timezone = typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC';

  let browser = 'Unknown';
  let os = 'Unknown';
  if (typeof navigator !== 'undefined') {
    const ua = navigator.userAgent;
    if (ua.includes('Firefox')) browser = 'Firefox';
    else if (ua.includes('Chrome')) browser = 'Chrome';
    else if (ua.includes('Safari')) browser = 'Safari';
    else if (ua.includes('Edge')) browser = 'Edge';

    if (ua.includes('Windows')) os = 'Windows';
    else if (ua.includes('Macintosh')) os = 'macOS';
    else if (ua.includes('Linux')) os = 'Linux';
    else if (ua.includes('Android')) os = 'Android';
    else if (ua.includes('iPhone')) os = 'iOS';
  }

  return {
    'X-Device-Id': deviceId,
    'X-Browser': browser,
    'X-OS': os,
    'X-Screen-Resolution': screenResolution,
    'X-Timezone': timezone,
  };
}

function getHeaders(stepUpToken = null, extra = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...getTelemetryHeaders(),
  };
  const token = getOwnerToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (stepUpToken) headers['X-Owner-StepUp-Token'] = stepUpToken;
  return { ...headers, ...extra };
}

// ─── Generic request helpers ──────────────────────────────────────────────────

export async function chefGet(path) {
  const res = await fetch(`${API_BASE}/api/owner${path}`, {
    headers: getHeaders()
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Request failed: ${path}`);
  return data;
}

export async function chefPost(path, body = {}, stepUpToken = null) {
  const res = await fetch(`${API_BASE}/api/owner${path}`, {
    method: 'POST',
    headers: getHeaders(stepUpToken),
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Request failed: ${path}`);
  return data;
}

export async function chefPut(path, body = {}, stepUpToken = null) {
  const res = await fetch(`${API_BASE}/api/owner${path}`, {
    method: 'PUT',
    headers: getHeaders(stepUpToken),
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Request failed: ${path}`);
  return data;
}

export async function chefDelete(path, stepUpToken = null) {
  const res = await fetch(`${API_BASE}/api/owner${path}`, {
    method: 'DELETE',
    headers: getHeaders(stepUpToken),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Request failed: ${path}`);
  return data;
}

// ─── Named API methods (backwards-compatible) ─────────────────────────────────

export const chefApi = {
  // Auth
  login: (email, password) =>
    chefPost('/auth/login', { email, password }),

  verifyMfa: async (email, code, backupCode, emailOtp) => {
    const telemetry = getTelemetryHeaders();
    const data = await chefPost('/auth/mfa-verify', {
      email,
      code,
      backupCode,
      emailOtp,
      deviceId: telemetry['X-Device-Id'],
      deviceName: `${telemetry['X-Browser']} on ${telemetry['X-OS']}`,
      fingerprint: `${telemetry['X-Screen-Resolution']}-${telemetry['X-Timezone']}`
    });
    if (data.token) localStorage.setItem('chef_session_token', data.token);
    return data;
  },

  setupMfa: () => chefPost('/auth/mfa-setup'),
  confirmMfa: (secret, token) => chefPost('/auth/mfa-confirm', { secret, token }),
  getSession: () => chefGet('/auth/session'),

  logout: async () => {
    try { await chefPost('/auth/logout'); }
    finally { localStorage.removeItem('chef_session_token'); }
  },

  revokeAllSessions: () => chefPost('/auth/revoke-all-sessions'),

  /**
   * Request a step-up token (Password + TOTP required)
   * This is called by ChefStepUpModal automatically.
   */
  challenge: (password, totpCode) => chefPost('/auth/challenge', { password, totpCode }),

  // Analytics
  getAnalytics: () => chefGet('/analytics'),

  // Restaurants — critical mutations require a stepUpToken
  getRestaurants: (search = '', status = 'all') =>
    chefGet(`/restaurants?search=${encodeURIComponent(search)}&status=${status}`),

  updateRestaurantStatus: (slug, status, stepUpToken, reason) =>
    chefPut(`/restaurants/${slug}/status`, { status, reason }, stepUpToken),

  updateSubscription: (slug, data, stepUpToken) =>
    chefPut(`/restaurants/${slug}/subscription`, data, stepUpToken),

  deleteRestaurant: (slug, stepUpToken) =>
    chefDelete(`/restaurants/${slug}`, stepUpToken),

  // Subscriptions & Revenue
  getSubscriptionOverview: () => chefGet('/subscriptions/overview'),
  createInvoice: (data) => chefPost('/subscriptions/invoice', data),
  getSubscriptionTimeline: (slug) => chefGet(`/subscriptions/${slug}/timeline`),
  getSubscriptionPayments: (slug) => chefGet(`/subscriptions/${slug}/payments`),
  getSubscriptionReminders: (slug) => chefGet(`/subscriptions/${slug}/reminders`),
  upgradeSubscription: (slug, planId, billingCycle) =>
    chefPost(`/subscriptions/${slug}/upgrade`, { planId, billingCycle }),
  downgradeSubscription: (slug, planId) =>
    chefPost(`/subscriptions/${slug}/downgrade`, { planId }),
  extendTrial: (slug, extraDays) =>
    chefPost(`/subscriptions/${slug}/extend-trial`, { extraDays }),
  suspendSubscription: (slug) =>
    chefPost(`/subscriptions/${slug}/suspend`),
  restoreSubscription: (slug) =>
    chefPost(`/subscriptions/${slug}/restore`),
  restrictSubscription: (slug) =>
    chefPost(`/subscriptions/${slug}/restrict`),
  unrestrictSubscription: (slug) =>
    chefPost(`/subscriptions/${slug}/unrestrict`),
  deleteSubscription: (slug) =>
    chefPost(`/subscriptions/${slug}/delete`),
  cancelDeletion: (slug) =>
    chefPost(`/subscriptions/${slug}/cancel-deletion`),
  runExpiryEngine: () => chefPost('/subscriptions/run-expiry'),
  runReminderEngine: () => chefPost('/subscriptions/run-reminders'),

  // Feature Flags — critical mutations require a stepUpToken
  getFeatureFlags: () => chefGet('/flags'),
  toggleFeatureFlag: (key, isEnabled, stepUpToken, reason) =>
    chefPut(`/flags/${key}`, { isEnabled, reason }, stepUpToken),
  createFeatureFlag: (data, stepUpToken) =>
    chefPost('/flags', data, stepUpToken),

  // Platform Settings — critical mutations require a stepUpToken
  getSettings: () => chefGet('/settings'),
  updateSettings: (data, stepUpToken) => chefPut('/settings', data, stepUpToken),

  // System Health
  getHealth: () => chefGet('/health'),

  // Security Center
  getAuditLogs: (limit = 100) => chefGet(`/security/audit-logs?limit=${limit}`),
  getIpAllowlist: () => chefGet('/security/ip-allowlist'),
  addIpAllowlist: (ipAddress, description, stepUpToken) =>
    chefPost('/security/ip-allowlist', { ipAddress, description }, stepUpToken),
  removeIpAllowlist: (id, stepUpToken) =>
    chefDelete(`/security/ip-allowlist/${id}`, stepUpToken),

  // Passkeys / WebAuthn Options & Verify
  getPasskeyRegisterOptions: () =>
    chefPost('/auth/passkey/register-options'),
  verifyPasskeyRegister: (credential, name) =>
    chefPost('/auth/passkey/register-verify', { response: credential.response, credentialId: credential.id, name }),
  getPasskeyLoginOptions: (email) =>
    chefPost('/auth/passkey/login-options', { email }),
  verifyPasskeyLogin: async (email, credential) => {
    const telemetry = getTelemetryHeaders();
    const data = await chefPost('/auth/passkey/login-verify', {
      email,
      response: credential.response,
      credentialId: credential.id,
      browser: telemetry['X-Browser'],
      os: telemetry['X-OS'],
      screenResolution: telemetry['X-Screen-Resolution'],
      timezone: telemetry['X-Timezone']
    });
    if (data.token) localStorage.setItem('chef_session_token', data.token);
    return data;
  },

  // Device Management
  getDevices: () =>
    chefGet('/security/devices'),
  approveDevice: (id, stepUpToken) =>
    chefPost(`/security/devices/${id}/approve`, {}, stepUpToken),
  deleteDevice: (id, stepUpToken) =>
    chefDelete(`/security/devices/${id}`, stepUpToken),

  // Database Backup Export / Import (Restore)
  exportBackup: (stepUpToken) =>
    chefPost('/security/backup/export', {}, stepUpToken),
  restoreBackup: (backupData, stepUpToken) =>
    chefPost('/security/backup/restore', backupData, stepUpToken),

  // Programmatic Security Audit / Pen-Test Simulation (Layer 25)
  runPenTest: () =>
    chefGet('/security/pen-test'),

  // Emergency operations — all require stepUpToken
  emergencyLock: (stepUpToken) =>
    chefPost('/security/emergency-lock', {}, stepUpToken),
  toggleEmergencyLockdown: (enable, stepUpToken) =>
    chefPost('/security/emergency-lockdown', { enable }, stepUpToken),
};
