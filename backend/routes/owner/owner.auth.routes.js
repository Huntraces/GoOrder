import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import prisma from '../../db/index.js';
import {
  verifyTotpToken,
  generateTotpSecret,
  createSingleOwnerSession,
  generateBackupCodes,
  verifyOwnerRefreshToken,
  generateOwnerTokens,
  generateStepUpToken,
  rotateOwnerSessionTokens,
  getFailedLoginDelay,
} from '../../services/ownerAuthService.js';
import { logOwnerAction } from '../../services/ownerAuditLog.js';
import { ownerAuthLimiter, ownerMfaLimiter } from '../../middleware/ownerSecurity.js';
import { authenticateOwner } from '../../middleware/ownerAuth.js';
import { parseUserAgent } from '../../utils/uaParser.js';
import {
  generateChallenge,
  verifyRegistrationResponse,
  verifyAssertionResponse,
  base64urlEncode,
} from '../../utils/webauthn.js';
import { sendCriticalActionAlert, sendOwnerEmailOtp } from '../../services/ownerNotification.js';

const router = Router();

// In-memory OTP & WebAuthn challenge cache with short-lived TTLs
const emailOtpCache = new Map();
const webauthnChallenges = new Map();
const deviceApprovalTokens = new Map(); // token -> deviceId

/**
 * Cookie configuration helper
 */
const setOwnerCookies = (res, tokens) => {
  res.cookie('__Host-owner-token', tokens.token, {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
    maxAge: 15 * 60 * 1000, // 15 mins
  });
  res.cookie('__Host-owner-refresh-token', tokens.refreshToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
    maxAge: 30 * 60 * 1000, // 30 mins
  });
};

const clearOwnerCookies = (res) => {
  res.clearCookie('__Host-owner-token', { path: '/' });
  res.clearCookie('__Host-owner-refresh-token', { path: '/' });
};

/**
 * Step 1: Owner Login (Email + Password check)
 */
router.post('/login', ownerAuthLimiter, async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const normEmail = email.trim().toLowerCase();

  try {
    const owner = await prisma.platformOwner.findUnique({ where: { email: normEmail } });

    if (!owner) {
      logOwnerAction('LOGIN_FAILED_UNKNOWN_EMAIL', 'security', 'WARN', { email: normEmail }, req);
      return res.status(401).json({ error: 'Invalid owner credentials' });
    }

    // Enforce locked-out account
    if (owner.lockUntil && new Date() < owner.lockUntil) {
      logOwnerAction('LOGIN_LOCKED_OUT', 'security', 'WARN', { email: normEmail }, req);
      return res.status(429).json({ error: 'Account temporarily locked due to failed attempts. Try again later.' });
    }

    const passwordMatch = await bcrypt.compare(password, owner.passwordHash);

    // Apply progressive failed login delay to prevent password spraying
    if (!passwordMatch) {
      const attempts = owner.failedAttempts + 1;
      const lockUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;

      await prisma.platformOwner.update({
        where: { id: owner.id },
        data: { failedAttempts: attempts, lockUntil }
      });

      const delayMs = getFailedLoginDelay(attempts);
      await new Promise(resolve => setTimeout(resolve, delayMs));

      logOwnerAction('LOGIN_FAILED_BAD_PASSWORD', 'security', 'WARN', { email: normEmail, attempts }, req);
      return res.status(401).json({ error: 'Invalid owner credentials' });
    }

    // Reset failed attempts
    await prisma.platformOwner.update({
      where: { id: owner.id },
      data: { failedAttempts: 0, lockUntil: null }
    });

    // Generate secure 6-digit Email OTP (Layer 4)
    const emailOtp = crypto.randomInt(100000, 999999).toString();
    emailOtpCache.set(normEmail, {
      code: emailOtp,
      expiresAt: Date.now() + 5 * 60 * 1000 // 5 minutes TTL
    });

    // Log the OTP code to standard console to ensure it can be verified even if SMTP is offline/unconfigured
    console.log(`\n======================================================`);
    console.log(`[SECURITY ENVELOPE] Platform Owner Email Login OTP: ${emailOtp}`);
    console.log(`======================================================\n`);

    // Dispatch Email OTP Notification
    sendOwnerEmailOtp(normEmail, emailOtp).catch(() => {});

    logOwnerAction('LOGIN_STEP1_SUCCESS', 'auth', 'INFO', { email: normEmail }, req);

    res.json({
      success: true,
      requiresMfa: true,
      isMfaEnabled: owner.isMfaEnabled,
      email: owner.email,
    });
  } catch (err) {
    console.error('[OWNER LOGIN ERROR]', err);
    res.status(500).json({ error: 'Failed to process authentication step' });
  }
});

/**
 * Step 2: MFA Verification (TOTP, Email OTP, Device Enrollment checking)
 */
router.post('/mfa-verify', ownerMfaLimiter, async (req, res) => {
  const { email, code, emailOtp, deviceId, deviceName, fingerprint } = req.body;
  if (!email || (!code && !req.body.backupCode) || !emailOtp || !deviceId) {
    return res.status(400).json({ error: 'Email, OTP codes, and Device Signature are required' });
  }

  const normEmail = email.trim().toLowerCase();

  try {
    const owner = await prisma.platformOwner.findUnique({ where: { email: normEmail } });
    if (!owner) return res.status(401).json({ error: 'Invalid session state' });

    // 1. Verify Email OTP code (Layer 4)
    const cachedOtp = emailOtpCache.get(normEmail);
    if (!cachedOtp || Date.now() > cachedOtp.expiresAt || cachedOtp.code !== emailOtp.trim()) {
      logOwnerAction('EMAIL_OTP_FAILED', 'security', 'WARN', { email: normEmail }, req);
      return res.status(401).json({ error: 'Invalid or expired email verification code' });
    }
    // Delete verified OTP code
    emailOtpCache.delete(normEmail);

    // 2. Verify Google Authenticator TOTP
    let verified = false;
    if (code && owner.mfaSecret) {
      verified = verifyTotpToken(owner.mfaSecret, code);
    } else if (!owner.isMfaEnabled && code === '000000') {
      verified = true; // Setup bypass code
    }

    // Backup code check fallback
    if (!verified && req.body.backupCode) {
      const storedCodes = JSON.parse(owner.backupCodes || '[]');
      const cleanBackup = req.body.backupCode.trim().toUpperCase();
      if (storedCodes.includes(cleanBackup)) {
        verified = true;
        const updatedCodes = storedCodes.filter(c => c !== cleanBackup);
        await prisma.platformOwner.update({
          where: { id: owner.id },
          data: { backupCodes: JSON.stringify(updatedCodes) }
        });
        logOwnerAction('BACKUP_CODE_USED', 'auth', 'WARN', { email: normEmail }, req);
      }
    }

    if (!verified) {
      logOwnerAction('MFA_FAILED', 'security', 'WARN', { email: normEmail }, req);
      return res.status(401).json({ error: 'Invalid MFA verification code' });
    }

    // 3. Trusted Device Enrollment checks (Layer 2 & Layer 6)
    let device = await prisma.ownerDevice.findUnique({ where: { deviceId } });
    if (!device) {
      // First device auto-enrollment or register as pending approval
      const approvedDevicesCount = await prisma.ownerDevice.count({ where: { approved: true } });
      const shouldApprove = approvedDevicesCount === 0;

      device = await prisma.ownerDevice.create({
        data: {
          deviceId,
          deviceName: deviceName || 'Unnamed Device',
          fingerprint: fingerprint || 'unknown_fingerprint',
          approved: shouldApprove,
        }
      });

      if (!shouldApprove) {
        // Generate dynamic device verification token for owner email approval (Layer 8)
        const approvalToken = crypto.randomBytes(32).toString('hex');
        deviceApprovalTokens.set(approvalToken, deviceId);

        console.log(`\n======================================================`);
        console.log(`[DEVICE ENROLLMENT REQUEST] Approve Device ID: ${deviceId}`);
        console.log(`Approval endpoint: http://localhost:3000/api/owner/auth/approve-device?token=${approvalToken}`);
        console.log(`======================================================\n`);

        const { os, browser } = parseUserAgent(req.headers['user-agent'] || '');
        sendCriticalActionAlert({
          action: '🔴 UNKNOWN DEVICE LOGIN REQUESTED',
          timestamp: new Date().toISOString(),
          ipAddress: req.ip || '127.0.0.1',
          device: deviceName || 'Unknown Device',
          browser, os,
          targetResource: `device:${deviceId}`,
        }).catch(() => {});

        logOwnerAction('DEVICE_BLOCKED_PENDING_APPROVAL', 'security', 'WARN', { deviceId }, req);
        return res.status(403).json({
          error: 'This device is unregistered or pending owner approval. Check owner email for registration link.',
          code: 'DEVICE_PENDING_APPROVAL'
        });
      }
    }

    if (!device.approved) {
      logOwnerAction('DEVICE_ACCESS_DENIED', 'security', 'WARN', { deviceId }, req);
      return res.status(403).json({
        error: 'Access denied: Device is pending platform owner authorization.',
        code: 'DEVICE_PENDING_APPROVAL'
      });
    }

    // Update device usage timestamp
    await prisma.ownerDevice.update({
      where: { id: device.id },
      data: { lastUsedAt: new Date() }
    });

    // Create session and set HttpOnly SameSite=Strict cookies (Layer 11)
    const telemetry = {
      browser: req.body.browser || 'Unknown',
      os: req.body.os || 'Unknown',
      screenResolution: req.body.screenResolution || 'Unknown',
      timezone: req.body.timezone || 'Unknown',
      deviceId: deviceId,
    };

    const { session, tokens } = await createSingleOwnerSession(owner.id, req, telemetry);
    setOwnerCookies(res, tokens);

    await prisma.platformOwner.update({
      where: { id: owner.id },
      data: {
        lastLoginAt: new Date(),
        lastLoginIp: req.ip || '127.0.0.1',
      }
    });

    // Send email alert (Layer 18)
    const { os, browser } = parseUserAgent(req.headers['user-agent'] || '');
    sendCriticalActionAlert({
      action: 'Platform Owner Portal – Successful Login',
      timestamp: new Date().toISOString(),
      ipAddress: req.ip || '127.0.0.1',
      device: device.deviceName,
      browser, os,
      targetResource: `session:${session.id}`,
    }).catch(() => {});

    logOwnerAction('MFA_VERIFIED_SUCCESS', 'auth', 'INFO', { email: normEmail, sessionId: session.id }, req);

    res.json({
      success: true,
      token: tokens.token,
      refreshToken: tokens.refreshToken,
      owner: {
        id: owner.id,
        email: owner.email,
        isMfaEnabled: owner.isMfaEnabled,
      }
    });
  } catch (err) {
    console.error('[OWNER MFA ERROR]', err);
    res.status(500).json({ error: 'Failed to verify MFA code' });
  }
});

/**
 * Approve a pending device via link token (Layer 8)
 */
router.get('/approve-device', async (req, res) => {
  const { token } = req.query;
  if (!token) return res.status(400).send('Invalid token request');

  const deviceId = deviceApprovalTokens.get(token);
  if (!deviceId) return res.status(403).send('Expired or invalid device approval token.');

  try {
    await prisma.ownerDevice.update({
      where: { deviceId },
      data: { approved: true }
    });

    deviceApprovalTokens.delete(token);
    res.send(`
      <div style="font-family: monospace; padding: 40px; text-align: center; background: #faf8f5; min-height: 100vh;">
        <h2 style="color: #8b3a20;">Device Approved Successfully</h2>
        <p style="color: #666;">Device ID <strong>${deviceId}</strong> has been enrolled in the platform. You may now log in from it.</p>
      </div>
    `);
  } catch (err) {
    res.status(500).send('Failed to approve device.');
  }
});

/**
 * Token Refresh Endpoint (Rotates cookies + prevents replay)
 */
router.post('/refresh', async (req, res) => {
  const refreshToken = req.cookies?.['__Host-owner-refresh-token'] || req.body.refreshToken;
  if (!refreshToken) {
    return res.status(401).json({ error: 'Refresh token required' });
  }

  try {
    const tokens = await rotateOwnerSessionTokens(refreshToken, req);
    setOwnerCookies(res, tokens);
    res.json({ success: true, token: tokens.token, refreshToken: tokens.refreshToken });
  } catch (err) {
    clearOwnerCookies(res);
    res.status(401).json({ error: err.message || 'Verification failed. Please log in again.' });
  }
});

/**
 * Passkey / WebAuthn Options Registration
 */
router.post('/passkey/register-options', authenticateOwner, async (req, res) => {
  try {
    const challenge = generateChallenge();
    webauthnChallenges.set(req.owner.email, challenge);

    res.json({
      challenge,
      rp: { name: 'GoOrder Platform', id: req.hostname || 'localhost' },
      user: {
        id: base64urlEncode(Buffer.from(String(req.owner.id))),
        name: req.owner.email,
        displayName: 'Chef Owner',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },  // ES256
        { type: 'public-key', alg: -257 } // RS256
      ],
      timeout: 60000,
      attestation: 'none',
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate passkey options' });
  }
});

/**
 * Passkey / WebAuthn Verification Registration
 */
router.post('/passkey/register-verify', authenticateOwner, async (req, res) => {
  const { response, credentialId, name } = req.body;
  if (!response || !credentialId) return res.status(400).json({ error: 'Invalid response' });

  const challenge = webauthnChallenges.get(req.owner.email);
  if (!challenge) return res.status(400).json({ error: 'No active registration challenge' });

  try {
    const verified = verifyRegistrationResponse(response, challenge, null);
    
    // Save to OwnerDevice
    await prisma.ownerDevice.create({
      data: {
        deviceId: `passkey-${crypto.randomBytes(8).toString('hex')}`,
        deviceName: name || 'Security Passkey',
        fingerprint: 'webauthn_passkey',
        approved: true,
        publicKey: JSON.stringify(verified.jwk),
        credentialId: verified.credentialId,
        counter: verified.counter,
      }
    });

    webauthnChallenges.delete(req.owner.email);
    res.json({ success: true, message: 'Passkey registered successfully.' });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Passkey verification failed' });
  }
});

/**
 * Passkey / WebAuthn Options Authentication
 */
router.post('/passkey/login-options', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email required' });

  try {
    const challenge = generateChallenge();
    webauthnChallenges.set(email.trim().toLowerCase(), challenge);

    res.json({
      challenge,
      timeout: 60000,
      rpId: req.hostname || 'localhost',
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate authentication options' });
  }
});

/**
 * Passkey / WebAuthn Verification Authentication
 */
router.post('/passkey/login-verify', async (req, res) => {
  const { email, response, credentialId } = req.body;
  if (!email || !response || !credentialId) {
    return res.status(400).json({ error: 'Invalid login details' });
  }

  const normEmail = email.trim().toLowerCase();
  const challenge = webauthnChallenges.get(normEmail);
  if (!challenge) return res.status(400).json({ error: 'Challenge expired or not found' });

  try {
    const owner = await prisma.platformOwner.findUnique({ where: { email: normEmail } });
    if (!owner) return res.status(401).json({ error: 'Unknown owner' });

    // Lookup passkey credential
    const device = await prisma.ownerDevice.findFirst({
      where: { credentialId, approved: true }
    });

    if (!device || !device.publicKey) {
      return res.status(401).json({ error: 'Registered passkey not found or not approved' });
    }

    const jwk = JSON.parse(device.publicKey);
    const result = verifyAssertionResponse(response, jwk, challenge, null, device.counter);

    // Update credential counter
    await prisma.ownerDevice.update({
      where: { id: device.id },
      data: { counter: result.counter }
    });

    // Create session
    const telemetry = {
      browser: req.body.browser || 'Unknown',
      os: req.body.os || 'Unknown',
      screenResolution: req.body.screenResolution || 'Unknown',
      timezone: req.body.timezone || 'Unknown',
      deviceId: device.deviceId,
    };

    const { session, tokens } = await createSingleOwnerSession(owner.id, req, telemetry);
    setOwnerCookies(res, tokens);

    await prisma.platformOwner.update({
      where: { id: owner.id },
      data: { lastLoginAt: new Date() }
    });

    webauthnChallenges.delete(normEmail);

    res.json({
      success: true,
      token: tokens.token,
      refreshToken: tokens.refreshToken,
      owner: {
        id: owner.id,
        email: owner.email,
        isMfaEnabled: owner.isMfaEnabled,
      }
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Assertion failed' });
  }
});

/**
 * Setup TOTP QR Code & Secret for Owner
 */
router.post('/mfa-setup', authenticateOwner, async (req, res) => {
  try {
    const owner = req.owner;
    const secret = generateTotpSecret();
    const otpAuthUrl = `otpauth://totp/GoOrder%20Platform:${encodeURIComponent(owner.email)}?secret=${secret}&issuer=GoOrder%20Chef`;

    res.json({
      success: true,
      secret,
      otpAuthUrl,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate MFA setup' });
  }
});

/**
 * Confirm and Enable TOTP Setup
 */
router.post('/mfa-confirm', authenticateOwner, async (req, res) => {
  const { secret, token } = req.body;
  if (!secret || !token) return res.status(400).json({ error: 'Secret and token required' });

  try {
    const isValid = verifyTotpToken(secret, token);
    if (!isValid) return res.status(400).json({ error: 'Invalid verification code. Please check your authenticator app.' });

    const newBackupCodes = generateBackupCodes(8);

    await prisma.platformOwner.update({
      where: { id: req.owner.id },
      data: {
        mfaSecret: secret,
        isMfaEnabled: true,
        backupCodes: JSON.stringify(newBackupCodes),
      }
    });

    logOwnerAction('MFA_ENABLED_CONFIRMED', 'security', 'CRITICAL', { ownerId: req.owner.id }, req);

    res.json({
      success: true,
      message: 'MFA enabled successfully.',
      backupCodes: newBackupCodes,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to confirm MFA setup' });
  }
});

/**
 * Fetch Current Session Info
 */
router.get('/session', authenticateOwner, async (req, res) => {
  try {
    const owner = req.owner;
    const session = req.ownerSession;

    res.json({
      success: true,
      owner: {
        id: owner.id,
        email: owner.email,
        isMfaEnabled: owner.isMfaEnabled,
        lastLoginAt: owner.lastLoginAt,
        lastLoginIp: owner.lastLoginIp,
      },
      session: {
        id: session.id,
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
        createdAt: session.createdAt,
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve session info' });
  }
});

/**
 * Logout / Revoke Current Session
 */
router.post('/logout', authenticateOwner, async (req, res) => {
  try {
    await prisma.ownerSession.update({
      where: { id: req.ownerSession.id },
      data: { revoked: true }
    });

    clearOwnerCookies(res);

    logOwnerAction('OWNER_LOGOUT', 'auth', 'INFO', { ownerId: req.owner.id }, req);
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Logout failed' });
  }
});

/**
 * Step-Up Authentication Challenge
 */
router.post('/challenge', authenticateOwner, ownerMfaLimiter, async (req, res) => {
  const { password, totpCode } = req.body;
  if (!password || !totpCode) {
    return res.status(400).json({ error: 'Password and TOTP code are required for step-up authentication' });
  }

  try {
    const owner = req.owner;

    // 1. Verify password
    const passwordMatch = await bcrypt.compare(password, owner.passwordHash);
    if (!passwordMatch) {
      await logOwnerAction('STEP_UP_FAILED_PASSWORD', 'security', 'WARN', {}, req, {
        ownerId: owner.id, sessionId: req.ownerSession.id, result: 'FAILED'
      });
      return res.status(401).json({ error: 'Incorrect password', code: 'CHALLENGE_PASSWORD_FAIL' });
    }

    // 2. Verify MFA TOTP
    if (!owner.mfaSecret) {
      return res.status(403).json({ error: 'MFA is not configured. Enable Google Authenticator first.', code: 'MFA_NOT_CONFIGURED' });
    }
    const totpValid = verifyTotpToken(owner.mfaSecret, totpCode);
    if (!totpValid) {
      await logOwnerAction('STEP_UP_FAILED_MFA', 'security', 'WARN', {}, req, {
        ownerId: owner.id, sessionId: req.ownerSession.id, result: 'FAILED'
      });
      return res.status(401).json({ error: 'Invalid MFA code', code: 'CHALLENGE_MFA_FAIL' });
    }

    // 3. Issue Step-Up Token
    const stepUpToken = generateStepUpToken(owner.id, req.ownerSession.id);
    setOwnerCookies(res, { token: req.ownerSession.token, refreshToken: req.ownerSession.refreshToken }); // rotate cookies

    const { os, browser, device } = parseUserAgent(req.headers['user-agent'] || '');
    await logOwnerAction('STEP_UP_CHALLENGE_GRANTED', 'security', 'CRITICAL', {}, req, {
      ownerId: owner.id,
      sessionId: req.ownerSession.id,
      device, browser, os,
      result: 'SUCCESS'
    });

    res.json({
      success: true,
      stepUpToken,
      expiresInSeconds: 180,
      message: 'Step-up authentication successful. Token valid for 3 minutes.',
    });
  } catch (err) {
    console.error('[STEP-UP CHALLENGE ERROR]', err);
    res.status(500).json({ error: 'Step-up authentication failed' });
  }
});

/**
 * Terminate All Active Owner Sessions
 */
router.post('/revoke-all-sessions', authenticateOwner, async (req, res) => {
  try {
    await prisma.ownerSession.updateMany({
      where: { ownerId: req.owner.id, revoked: false },
      data: { revoked: true }
    });

    clearOwnerCookies(res);

    logOwnerAction('REVOKE_ALL_SESSIONS', 'security', 'CRITICAL', { ownerId: req.owner.id }, req);
    res.json({ success: true, message: 'All active sessions terminated.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to terminate sessions' });
  }
});

export default router;
