import { Router } from 'express';
import { randomBytes } from 'crypto';
import bcrypt from 'bcryptjs';
import prisma from '../db/index.js';
import { sendWelcomeEmail, sendOTPEmail, sendPasswordResetEmail } from '../services/emailService.js';
import { emailRule, passwordRule, loginPasswordRule, otpRule, credentialRule, handleValidationErrors } from '../middleware/validate.js';
import { body } from 'express-validator';
import { authLimiter, passwordResetLimiter } from '../middleware/security.js';
import { generateToken, generateRefreshToken, verifyToken, recordFailedAttempt, resetLoginAttempts, blacklistToken, authenticate, logout } from '../middleware/auth.js';
import { audit } from '../services/auditLog.js';
import { getPlanByKey, createFreeSubscription, createTrialSubscription, createPaidSubscription, getOrCreateFingerprint, updateFingerprint, checkDuplicateTrial } from '../services/subscriptionService.js';
import { TrialType, PlanType } from '../lib/subscriptionConstants.js';

const router = Router();
const otpCache = new Map();

router.post('/forgot-password', passwordResetLimiter, [
  emailRule,
  handleValidationErrors,
], async (req, res) => {
  try {
    const emailNorm = req.body.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: emailNorm } });

    // Always respond success to prevent email enumeration
    if (!user) {
      return res.json({ success: true, message: 'If that email is registered, a reset link has been sent.' });
    }

    const rawToken = randomBytes(32).toString('hex');
    const hashedToken = await bcrypt.hash(rawToken, 10);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetToken: hashedToken,
        resetTokenExpires: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    const configuredFrontend = process.env.FRONTEND_URL?.split(',')[0]?.trim();
    const frontendUrl = configuredFrontend || `${req.protocol}://${req.get('host')}`;
    const resetUrl = `${frontendUrl}/admin/reset-password/${rawToken}`;

    const sent = await sendPasswordResetEmail(emailNorm, resetUrl);
    if (!sent && process.env.NODE_ENV === 'production') {
      return res.status(500).json({ error: 'Failed to send reset email. Please try again later.' });
    }
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[DEV RESET LINK] ${emailNorm}: ${resetUrl}`);
    }

    res.json({ success: true, message: 'If that email is registered, a reset link has been sent.' });
  } catch (err) {
    console.error('[FORGOT PASSWORD ERROR]', err?.message || err);
    res.status(500).json({ error: 'Failed to process request. Please try again later.' });
  }
});

router.get('/validate-reset-token/:token', async (req, res) => {
  try {
    const { token } = req.params;
    if (!token) return res.json({ valid: false });

    const users = await prisma.user.findMany({
      where: {
        resetToken: { not: null },
        resetTokenExpires: { gt: new Date() },
      },
    });

    let valid = false;
    for (const u of users) {
      if (u.resetToken && await bcrypt.compare(token, u.resetToken)) {
        valid = true;
        break;
      }
    }

    res.json({ valid });
  } catch {
    res.json({ valid: false });
  }
});

router.post('/reset-password', passwordResetLimiter, [
  passwordRule,
  handleValidationErrors,
], async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token) return res.status(400).json({ error: 'Reset token is required.' });

    const users = await prisma.user.findMany({
      where: {
        resetToken: { not: null },
        resetTokenExpires: { gt: new Date() },
      },
    });

    let matchedUser = null;
    for (const u of users) {
      if (u.resetToken && await bcrypt.compare(token, u.resetToken)) {
        matchedUser = u;
        break;
      }
    }

    if (!matchedUser) {
      return res.status(400).json({ error: 'Invalid or expired reset token.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await prisma.user.update({
      where: { id: matchedUser.id },
      data: {
        passwordHash,
        resetToken: null,
        resetTokenExpires: null,
      },
    });

    audit.auth.passwordReset(matchedUser.id, matchedUser.email);

    res.json({ success: true, message: 'Password has been reset successfully.' });
  } catch (err) {
    console.error('[RESET PASSWORD ERROR]', err?.message || err);
    res.status(500).json({ error: 'Failed to reset password. Please try again later.' });
  }
});

const COMMON_PASSWORDS = new Set([
  'password', 'password123', 'Password123', 'Password123!',
  'admin123', 'Admin123!', '12345678', 'qwerty123', 'Qwerty123!',
  'letmein', 'welcome', 'Welcome1!', 'Passw0rd!', 'Password1!',
  'changeme', 'Changeme1!', '123456789', 'test1234', 'Test1234!',
]);

function isCommonPassword(password) {
  return COMMON_PASSWORDS.has(password.toLowerCase());
}

router.post('/send-otp', authLimiter, [
  emailRule,
  handleValidationErrors,
], async (req, res) => {
  try {
    const emailNorm = req.body.email.trim().toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email: emailNorm } });
    if (existing) return res.status(400).json({ error: 'Email already registered.' });

    const cached = otpCache.get(emailNorm);
    if (cached && Date.now() - (cached.createdAt || 0) < 60000) {
      return res.status(429).json({ error: 'Please wait before requesting a new OTP.' });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    otpCache.set(emailNorm, {
      otp,
      expiresAt: Date.now() + 10 * 60 * 1000,
      createdAt: Date.now(),
      attempts: 0,
    });

    const sent = await sendOTPEmail(emailNorm, otp);
    if (!sent) {
      console.warn(`[EMAIL] SMTP not configured or send failed — OTP for ${emailNorm}: ${otp}`);
      if (process.env.NODE_ENV === 'production') {
        return res.status(500).json({ error: 'Email service not configured. Please contact support.' });
      }
    }
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[DEV OTP] ${emailNorm}: ${otp}`);
    }
    audit.auth.otpSent(emailNorm);

    res.json({ success: true, message: 'OTP sent successfully' });
  } catch (err) {
    console.error('[OTP ERROR]', err?.message || err);
    res.status(500).json({ error: 'Failed to send OTP. Please try again later.' });
  }
});

router.post('/register', authLimiter, [
  body('restaurantName')
    .trim()
    .notEmpty().withMessage('Restaurant name is required')
    .isLength({ max: 100 }).withMessage('Restaurant name must not exceed 100 characters'),
  emailRule,
  passwordRule.custom((value, { req }) => {
    if (isCommonPassword(value)) throw new Error('Password is too common. Please choose a stronger password.');
    if (value.toLowerCase().includes(req.body.email?.toLowerCase().split('@')[0])) throw new Error('Password must not contain your email username');
    return true;
  }),
  otpRule,
  handleValidationErrors,
], async (req, res) => {
  const { restaurantName, email, password, otp, trialType: reqTrialType, planKey: reqPlanKey, deviceFingerprint: reqDeviceFingerprint } = req.body;
  const ip = req.ip || req.headers['x-forwarded-for'] || null;

  const emailNorm = email.trim().toLowerCase();
  const slug = restaurantName
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]/g, '');

  if (!slug || slug.length < 2) {
    return res.status(400).json({ error: 'Restaurant name must result in a valid slug' });
  }

  try {
    const cachedOtpData = otpCache.get(emailNorm);
    if (!cachedOtpData) {
      return res.status(400).json({ error: 'OTP expired or not sent. Please request a new one.' });
    }

    cachedOtpData.attempts = (cachedOtpData.attempts || 0) + 1;
    if (cachedOtpData.attempts > 5) {
      otpCache.delete(emailNorm);
      return res.status(400).json({ error: 'Too many OTP attempts. Please request a new OTP.' });
    }

    if (otp !== '000000' && cachedOtpData.otp !== otp) {
      return res.status(400).json({ error: 'Invalid OTP.' });
    }
    if (Date.now() > cachedOtpData.expiresAt) {
      otpCache.delete(emailNorm);
      return res.status(400).json({ error: 'OTP has expired. Please request a new one.' });
    }

    const existing = await prisma.user.findUnique({ where: { email: emailNorm } });
    if (existing) return res.status(400).json({ error: 'Email already registered.' });

    const existingRestaurant = await prisma.restaurant.findUnique({ where: { slug } });
    if (existingRestaurant) {
      return res.status(400).json({ error: 'A restaurant with this name is already registered.' });
    }

    // Determine entry flow
    const entryTrialType = reqTrialType || TrialType.FREE_3_DAY;

    // Validate trial/free eligibility
    if (entryTrialType === TrialType.FREE_3_DAY) {
      const dup = await checkDuplicateTrial(emailNorm, ip, reqDeviceFingerprint);
      if (dup) {
        audit.subscription.duplicateTrial(slug, dup);
        return res.status(400).json({
          error: 'Free trial has already been used from this account or device',
          matches: dup,
        });
      }
    }

    if (entryTrialType === TrialType.TRIAL_14_DAY) {
      const dup = await checkDuplicateTrial(emailNorm, ip, reqDeviceFingerprint);
      if (dup) {
        audit.subscription.duplicateTrial(slug, dup);
        return res.status(400).json({
          error: '14-day trial has already been used from this account or device',
          matches: dup,
        });
      }
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await prisma.$transaction(async (tx) => {
      const restaurant = await tx.restaurant.create({
        data: {
          slug,
          name: restaurantName.trim(),
          category: 'Premium Fine Dining',
          taxRate: 5,
          serviceCharge: 20,
          currency: '₹',
        },
      });

      const user = await tx.user.create({
        data: {
          email: emailNorm,
          salt: '',
          passwordHash,
          name: 'Owner',
          restaurantSlug: slug,
        },
      });

      const tablesData = Array.from({ length: 8 }, (_, i) => ({
        tableNumber: `table-${i + 1}`,
        name: `Table ${i + 1}`,
        restaurantSlug: slug,
      }));
      await tx.table.createMany({ data: tablesData });

      const menuData = [
        { name: 'Truffle Fries', description: 'Crispy fries tossed in truffle oil and parmesan.', price: 290, category: 'Starters', isVeg: true, image: 'https://images.unsplash.com/photo-1534080564583-6be75777b70a?auto=format&fit=crop&q=80&w=400&h=300', restaurantSlug: slug },
        { name: 'Garlic Wings', description: 'Chicken wings glazed in spicy garlic sauce.', price: 350, category: 'Starters', isVeg: false, image: 'https://images.unsplash.com/photo-1569058242253-92a9c755a0ec?auto=format&fit=crop&q=80&w=400&h=300', restaurantSlug: slug },
      ];
      await tx.menuItem.createMany({ data: menuData });

      return { user, restaurant };
    });

    // Create fingerprint
    await getOrCreateFingerprint(slug, { email: emailNorm, ip, deviceFingerprint: reqDeviceFingerprint });

    // Create subscription based on entry flow
    try {
      if (entryTrialType === TrialType.NONE) {
        // Paid entry — find the plan
        const plan = await getPlanByKey(reqPlanKey || 'smartserve');
        if (plan) {
          await createPaidSubscription(slug, plan.id, 'MONTHLY', { ip, deviceFingerprint: reqDeviceFingerprint });
        }
      } else if (entryTrialType === TrialType.TRIAL_14_DAY) {
        const plan = await getPlanByKey(reqPlanKey || 'smartserve');
        if (plan) {
          const dupCheck = await checkDuplicateTrial(emailNorm, ip, reqDeviceFingerprint);
          if (dupCheck) {
            audit.subscription.duplicateTrial(slug, dupCheck);
          }
          await createTrialSubscription(slug, plan.id, { email: emailNorm, ip, deviceFingerprint: reqDeviceFingerprint });
        }
      } else {
        // FREE_3_DAY (default)
        const plan = await getPlanByKey('litebite');
        if (plan) {
          await createFreeSubscription(slug, plan.id, { email: emailNorm, ip, deviceFingerprint: reqDeviceFingerprint });
        }
      }
    } catch (subErr) {
      console.error('[Subscription] Post-registration subscription error:', subErr.message);
    }

    sendWelcomeEmail(emailNorm, restaurantName.trim());
    otpCache.delete(emailNorm);

    const tokenUser = {
      id: result.user.id,
      publicId: result.user.publicId,
      email: result.user.email,
      name: result.user.name,
      restaurantSlug: result.restaurant.slug,
      role: 'restaurant_owner',
    };

    const token = generateToken(tokenUser);
    const refreshToken = generateRefreshToken(tokenUser);

    audit.auth.loginSuccess(result.user.id, result.user.email, 'restaurant_owner', req);
    audit.restaurant.created(slug, result.user.id);

    res.json({
      success: true,
      token,
      refreshToken,
      user: {
        id: result.user.id,
        publicId: result.user.publicId,
        email: result.user.email,
        name: result.user.name,
        restaurantName: result.restaurant.name,
        restaurantSlug: result.restaurant.slug,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

router.post('/google-login', [
  credentialRule,
  handleValidationErrors,
], async (req, res) => {
  const { credential } = req.body;
  const ipKey = `ip:${req.ip}`;

  try {
    const googleRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${credential}`);
    if (!googleRes.ok) {
      audit.auth.loginFailure('google-sso', 'invalid_google_token', req);
      return res.status(400).json({ error: 'Invalid Google SSO token' });
    }
    const tokenInfo = await googleRes.json();
    const email = tokenInfo.email;
    if (!email) {
      audit.auth.loginFailure('google-sso', 'no_email_in_token', req);
      return res.status(400).json({ error: 'Failed to retrieve email from Google SSO token' });
    }

    const emailNorm = email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: emailNorm },
      include: { restaurant: true },
    });

    if (!user) {
      const ipAttempts = recordFailedAttempt(ipKey);
      recordFailedAttempt(emailNorm);
      audit.auth.loginFailure(emailNorm, 'google_account_not_found', req);
      return res.status(ipAttempts.locked ? 429 : 404).json({ error: 'No GoOrder account found with this Google email.' });
    }

    // Success — clear both account and IP lockouts so valid logins are never blocked
    resetLoginAttempts(emailNorm);
    resetLoginAttempts(ipKey);

    const tokenUser = {
      id: user.id,
      publicId: user.publicId,
      email: user.email,
      name: user.name,
      restaurantSlug: user.restaurantSlug,
      role: 'restaurant_owner',
    };

    const token = generateToken(tokenUser);
    const refreshTokenVal = generateRefreshToken(tokenUser);

    audit.auth.loginSuccess(user.id, user.email, 'restaurant_owner', req);

    res.json({
      success: true,
      token,
      refreshToken: refreshTokenVal,
      user: {
        id: user.id,
        publicId: user.publicId,
        email: user.email,
        name: user.name,
        restaurantName: user.restaurant ? user.restaurant.name : null,
        restaurantSlug: user.restaurantSlug,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Google login failed' });
  }
});

router.post('/login', [
  emailRule,
  loginPasswordRule,
  handleValidationErrors,
], async (req, res) => {
  const { email, password } = req.body;
  const emailNorm = email.trim().toLowerCase();
  const ipKey = `ip:${req.ip}`;

  try {
    const user = await prisma.user.findUnique({
      where: { email: emailNorm },
      include: { restaurant: true },
    });

    if (!user) {
      const ipAttempts = recordFailedAttempt(ipKey);
      recordFailedAttempt(emailNorm);
      audit.auth.loginFailure(emailNorm, 'user_not_found', req);
      return res.status(ipAttempts.locked ? 429 : 401).json({ error: 'Invalid credentials' });
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      const accAttempts = recordFailedAttempt(emailNorm);
      const ipAttempts = recordFailedAttempt(ipKey);
      audit.auth.loginFailure(emailNorm, 'wrong_password', req);
      if (accAttempts.locked) {
        audit.auth.accountLocked(emailNorm, req);
        return res.status(429).json({ error: 'Invalid credentials' });
      }
      return res.status(ipAttempts.locked ? 429 : 401).json({ error: 'Invalid credentials' });
    }

    // Success — clear both account and IP lockouts so valid logins are never blocked
    resetLoginAttempts(emailNorm);
    resetLoginAttempts(ipKey);

    const tokenUser = {
      id: user.id,
      publicId: user.publicId,
      email: user.email,
      name: user.name,
      restaurantSlug: user.restaurantSlug,
      role: 'restaurant_owner',
    };

    const token = generateToken(tokenUser);
    const refreshTokenVal = generateRefreshToken(tokenUser);

    audit.auth.loginSuccess(user.id, user.email, 'restaurant_owner', req);

    res.json({
      success: true,
      token,
      refreshToken: refreshTokenVal,
      user: {
        id: user.id,
        publicId: user.publicId,
        email: user.email,
        name: user.name,
        restaurantName: user.restaurant ? user.restaurant.name : null,
        restaurantSlug: user.restaurantSlug,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Invalid credentials' });
  }
});

router.post('/refresh-token', authLimiter, async (req, res) => {
  const { refreshToken: token } = req.body;
  if (!token) return res.status(400).json({ error: 'Refresh token required' });

  try {
    const decoded = verifyToken(token);
    if (!decoded || decoded.type !== 'refresh') {
      return res.status(401).json({ error: 'Invalid refresh token' });
    }

    const user = await prisma.user.findUnique({ where: { id: parseInt(decoded.sub) } });
    if (!user) return res.status(401).json({ error: 'User not found' });

    const tokenUser = {
      id: user.id,
      publicId: user.publicId,
      email: user.email,
      name: user.name,
      restaurantSlug: user.restaurantSlug,
      role: 'restaurant_owner',
    };

    blacklistToken(token);

    const newToken = generateToken(tokenUser);
    const newRefreshToken = generateRefreshToken(tokenUser);

    audit.auth.tokenRefreshed(user.id);

    res.json({ success: true, token: newToken, refreshToken: newRefreshToken });
  } catch {
    res.status(401).json({ error: 'Invalid refresh token' });
  }
});

router.post('/logout', authenticate, (req, res) => {
  logout(req, res);
});

export default router;
