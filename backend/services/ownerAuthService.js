import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../db/index.js';
import { logOwnerAction } from './ownerAuditLog.js';

const OWNER_JWT_SECRET = process.env.OWNER_JWT_SECRET || 'fallback_owner_jwt_secret_3026_goorder';
const OWNER_REFRESH_SECRET = process.env.OWNER_REFRESH_SECRET || 'fallback_owner_refresh_secret_3026_goorder';

/**
 * Initialize Single Root Owner Account on startup
 */
export async function seedSingleOwnerAccount() {
  const email = (process.env.OWNER_EMAIL || 'chef@goorder.in').trim().toLowerCase();
  const rawPassword = process.env.OWNER_PASSWORD || 'ChefOwner#SecretPassword2026!';

  try {
    const passwordHash = await bcrypt.hash(rawPassword, 12);
    const existing = await prisma.platformOwner.findFirst();

    if (existing) {
      // Sync email, password hash, and unlock account on startup
      await prisma.platformOwner.update({
        where: { id: existing.id },
        data: {
          email,
          passwordHash,
          failedAttempts: 0,
          lockUntil: null,
        }
      });
      console.log(`[CHEF SETUP] Single Platform Owner account synced with .env: ${email}`);
    } else {
      const owner = await prisma.platformOwner.create({
        data: {
          email,
          passwordHash,
          isMfaEnabled: false,
          backupCodes: JSON.stringify(generateBackupCodes(8)),
        }
      });
      console.log(`[CHEF SETUP] Single Platform Owner account initialized: ${email}`);
    }

    // Seed default platform settings
    await prisma.platformSettings.upsert({
      where: { id: 1 },
      update: {},
      create: {
        id: 1,
        platformName: 'GoOrder SaaS Platform',
        supportEmail: 'chef@goorder.in',
        trialDays: 14,
        defaultPlan: 'Premium Fine Dining',
        maintenanceMode: false,
      }
    });

    // Seed default feature flags
    const defaultFlags = [
      { key: 'qr_ordering', name: 'QR Table Ordering', description: 'Enable digital menu & QR ordering across tables', isEnabled: true, category: 'core' },
      { key: 'online_payments', name: 'Online Payments (Razorpay)', description: 'Accept UPI and online card payments directly', isEnabled: true, category: 'finance' },
      { key: 'ai_recommendations', name: 'AI Menu Recommendations', description: 'AI-driven dish suggestions for diners', isEnabled: true, category: 'ai' },
      { key: 'cloud_printing', name: 'Thermal Cloud Printing', description: 'Auto-print kitchen tickets to Bluetooth/Network printers', isEnabled: true, category: 'hardware' },
      { key: 'delivery_module', name: 'Fleet Delivery Dispatch', description: 'Real-time delivery driver tracking and assignment', isEnabled: true, category: 'logistics' },
    ];

    for (const flag of defaultFlags) {
      await prisma.featureFlag.upsert({
        where: { key: flag.key },
        update: {},
        create: flag,
      });
    }

    await logOwnerAction('OWNER_ACCOUNT_SEEDED', 'system', 'CRITICAL', { email });
    console.log(`[CHEF SETUP] Single Platform Owner account initialized: ${email}`);
  } catch (err) {
    console.error('[CHEF SETUP ERROR] Failed to seed single owner account:', err?.message || err);
  }
}

/**
 * Helper to generate random alphanumeric backup codes
 */
export function generateBackupCodes(count = 8) {
  const codes = [];
  for (let i = 0; i < count; i++) {
    const code = crypto.randomBytes(4).toString('hex').toUpperCase();
    codes.push(`${code.slice(0, 4)}-${code.slice(4)}`);
  }
  return codes;
}

/**
 * Base32 Secret Generator for TOTP (RFC 4648)
 */
export function generateTotpSecret() {
  const buffer = crypto.randomBytes(20);
  const base32Chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let secret = '';
  let bits = 0;
  let value = 0;

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      secret += base32Chars[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return secret;
}

/**
 * Generate TOTP Token for a given secret at current timestamp
 */
export function verifyTotpToken(secret, token, window = 1) {
  if (!secret || !token) return false;
  const cleanToken = token.toString().trim().replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanToken)) return false;

  const epoch = Math.floor(Date.now() / 1000);
  const timeStep = 30;

  for (let i = -window; i <= window; i++) {
    const counter = Math.floor(epoch / timeStep) + i;
    const generated = generateHOTP(secret, counter);
    if (crypto.timingSafeEqual(Buffer.from(generated), Buffer.from(cleanToken))) {
      return true;
    }
  }
  return false;
}

function generateHOTP(secret, counter) {
  const base32Chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const key = [];
  let bits = 0;
  let val = 0;

  for (let i = 0; i < secret.length; i++) {
    val = (val << 5) | base32Chars.indexOf(secret[i].toUpperCase());
    bits += 5;
    if (bits >= 8) {
      key.push((val >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  const buffer = Buffer.alloc(8);
  for (let i = 0; i < 8; i++) {
    buffer[7 - i] = counter & 0xff;
    counter = counter >> 8;
  }

  const hmac = crypto.createHmac('sha1', Buffer.from(key));
  hmac.update(buffer);
  const digest = hmac.digest();

  const offset = digest[digest.length - 1] & 0xf;
  const code =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);

  const otp = (code % 1000000).toString();
  return otp.padStart(6, '0');
}

/**
 * Generate Dedicated Owner JWT Tokens
 */
/**
 * Generate Dedicated Owner JWT Tokens with strict 15m/30m expiries
 */
export function generateOwnerTokens(ownerId, sessionId) {
  const token = jwt.sign(
    { sub: ownerId, sessionId, role: 'platform_owner' },
    OWNER_JWT_SECRET,
    { expiresIn: '15m' }
  );

  const refreshToken = jwt.sign(
    { sub: ownerId, sessionId, type: 'owner_refresh' },
    OWNER_REFRESH_SECRET,
    { expiresIn: '30m' }
  );

  return { token, refreshToken };
}

/**
 * Generate a short-lived (3 min) Step-Up Token for critical operations.
 * Only issued after a successful Password + MFA challenge.
 */
export function generateStepUpToken(ownerId, sessionId, actionScope = 'CRITICAL') {
  return jwt.sign(
    {
      sub: ownerId,
      sessionId,
      scope: actionScope,
      type: 'step_up',
      iat: Math.floor(Date.now() / 1000),
    },
    OWNER_JWT_SECRET,
    { expiresIn: '3m' }
  );
}

/**
 * Verify Owner Access Token
 */
export function verifyOwnerToken(token) {
  try {
    return jwt.verify(token, OWNER_JWT_SECRET);
  } catch {
    return null;
  }
}

/**
 * Verify Owner Refresh Token
 */
export function verifyOwnerRefreshToken(refreshToken) {
  try {
    return jwt.verify(refreshToken, OWNER_REFRESH_SECRET);
  } catch {
    return null;
  }
}

/**
 * Enforce Single Active Session rule and record browser binding telemetry
 */
export async function createSingleOwnerSession(ownerId, req, telemetry = {}) {
  // Revoke all previous active sessions for single active session rule
  await prisma.ownerSession.updateMany({
    where: { ownerId, revoked: false },
    data: { revoked: true }
  });

  const tempToken = crypto.randomBytes(32).toString('hex');
  const tempRefresh = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 mins absolute refresh token expiry

  const ipAddress = req?.ip || req?.headers?.['x-forwarded-for'] || '127.0.0.1';
  const userAgent = req?.headers?.['user-agent'] || 'ChefBrowser/1.0';

  const session = await prisma.ownerSession.create({
    data: {
      ownerId,
      token: tempToken,
      refreshToken: tempRefresh,
      ipAddress,
      userAgent,
      browser: telemetry.browser || 'Unknown',
      os: telemetry.os || 'Unknown',
      screenResolution: telemetry.screenResolution || 'Unknown',
      timezone: telemetry.timezone || 'Unknown',
      deviceId: telemetry.deviceId || 'Unknown',
      expiresAt,
    }
  });

  const tokens = generateOwnerTokens(ownerId, session.id);

  // Store actual tokens
  await prisma.ownerSession.update({
    where: { id: session.id },
    data: {
      token: tokens.token,
      refreshToken: tokens.refreshToken,
    }
  });

  return { session, tokens };
}

/**
 * Rotate owner refresh tokens with strict replay detection
 */
export async function rotateOwnerSessionTokens(oldRefreshToken, req) {
  const decoded = verifyOwnerRefreshToken(oldRefreshToken);
  if (!decoded) {
    throw new Error('Invalid or expired refresh token');
  }

  const session = await prisma.ownerSession.findUnique({
    where: { id: decoded.sessionId }
  });

  if (!session || session.revoked) {
    throw new Error('Session has been revoked or is inactive');
  }

  // Replay detection: check if the provided refresh token matches the stored refresh token
  if (session.refreshToken !== oldRefreshToken) {
    // Attack detected: revoke the entire session immediately
    await prisma.ownerSession.update({
      where: { id: session.id },
      data: { revoked: true }
    });
    await logOwnerAction('REFRESH_TOKEN_REPLAY_ATTACK', 'security', 'CRITICAL', {
      sessionId: session.id,
      ip: req?.ip || 'unknown'
    }, req);
    throw new Error('Security Alert: Replay attack detected. Session revoked.');
  }

  // Rotate tokens
  const tokens = generateOwnerTokens(session.ownerId, session.id);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes rolling absolute expiry

  // Update session with new tokens
  await prisma.ownerSession.update({
    where: { id: session.id },
    data: {
      token: tokens.token,
      refreshToken: tokens.refreshToken,
      expiresAt,
      lastActiveAt: new Date(),
    }
  });

  return tokens;
}

/**
 * Progressive delay for failed logins (brute-force mitigation)
 */
export function getFailedLoginDelay(failedAttempts) {
  if (failedAttempts === 0) return 0;
  return Math.min(15000, Math.pow(2, failedAttempts) * 200); // up to 15s delay
}

