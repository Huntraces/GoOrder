import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { audit } from '../services/auditLog.js';
import { trackInvalidToken, trackPermissionDenied, trackIDORAttempt } from '../services/securityMonitor.js';

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  if (process.env.NODE_ENV === 'production') {
    console.error('[FATAL] JWT_SECRET must be set to a secure random string of at least 32 characters in production.');
    process.exit(1);
  } else {
    const fallback = process.env.JWT_SECRET || crypto.randomBytes(64).toString('hex');
    console.warn('[WARN] JWT_SECRET not set or too short. Using auto-generated ephemeral secret. Set JWT_SECRET in .env for production.');
  }
}

const ACTUAL_SECRET = JWT_SECRET || crypto.randomBytes(64).toString('hex');
const JWT_EXPIRY = process.env.JWT_EXPIRY || '24h';
const JWT_REFRESH_EXPIRY = process.env.JWT_REFRESH_EXPIRY || '7d';
const JWT_ISSUER = 'goorder';
const JWT_AUDIENCE = 'goorder-api';

const LOGIN_ATTEMPTS = new Map();
const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000;

const BLACKLISTED_TOKENS = new Set();

export function generateToken(user) {
  const payload = {
    sub: String(user.id),
    publicId: user.publicId,
    rsl: user.restaurantSlug || null,
    rol: user.role || 'restaurant_owner',
    jti: crypto.randomBytes(16).toString('hex'),
    iat: Math.floor(Date.now() / 1000),
  };
  return jwt.sign(payload, ACTUAL_SECRET, {
    expiresIn: JWT_EXPIRY,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}

export function generateRefreshToken(user) {
  const payload = {
    sub: String(user.id),
    type: 'refresh',
    jti: crypto.randomBytes(16).toString('hex'),
    iat: Math.floor(Date.now() / 1000),
  };
  return jwt.sign(payload, ACTUAL_SECRET, {
    expiresIn: JWT_REFRESH_EXPIRY,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}

export function verifyToken(token) {
  try {
    const decoded = jwt.verify(token, ACTUAL_SECRET, {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });
    if (BLACKLISTED_TOKENS.has(token)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function blacklistToken(token) {
  BLACKLISTED_TOKENS.add(token);
}

export function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.split(' ')[1];
  if (!token || token.length > 4096) {
    trackInvalidToken(req.ip);
    return res.status(401).json({ error: 'Invalid token' });
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    trackInvalidToken(req.ip);
    audit.security.invalidToken(req.originalUrl, req.ip);
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  req.user = decoded;
  req.token = token;
  next();
}

export function checkLoginAttempts(identifier) {
  const entry = LOGIN_ATTEMPTS.get(identifier);
  if (!entry) return { locked: false, remaining: LOCKOUT_THRESHOLD };

  if (entry.locked && Date.now() > entry.lockExpiresAt) {
    LOGIN_ATTEMPTS.delete(identifier);
    return { locked: false, remaining: LOCKOUT_THRESHOLD };
  }

  if (entry.locked) {
    const remainingMs = entry.lockExpiresAt - Date.now();
    return { locked: true, remaining: 0, remainingMs };
  }

  return { locked: false, remaining: LOCKOUT_THRESHOLD - entry.attempts };
}

export function recordFailedAttempt(identifier) {
  const entry = LOGIN_ATTEMPTS.get(identifier) || { attempts: 0, locked: false, lockExpiresAt: null };
  entry.attempts += 1;

  if (entry.attempts >= LOCKOUT_THRESHOLD) {
    entry.locked = true;
    entry.lockExpiresAt = Date.now() + LOCKOUT_DURATION;
    audit.auth.accountLocked(identifier, null);
  }

  LOGIN_ATTEMPTS.set(identifier, entry);
  return entry;
}

export function resetLoginAttempts(identifier) {
  LOGIN_ATTEMPTS.delete(identifier);
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!roles.includes(req.user.rol)) {
      audit.authz.denied(req.user.sub, req.user.rol, roles, req.originalUrl, req);
      trackPermissionDenied(req.user.sub, req.originalUrl, req.ip);
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

export function requireOwnership(getOwnerId) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const ownerId = getOwnerId(req);
    if (!ownerId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const userSlug = req.user.rsl;
    if (userSlug && userSlug !== ownerId) {
      audit.authz.idorBlocked(req.user.sub, userSlug, ownerId, req.originalUrl, req);
      trackIDORAttempt(req.user.sub, req.ip);
      return res.status(403).json({ error: 'Access denied' });
    }

    next();
  };
}

export function refreshToken(req, res) {
  const { refreshToken: token } = req.body;
  if (!token) {
    return res.status(400).json({ error: 'Refresh token required' });
  }

  const decoded = verifyToken(token);
  if (!decoded || decoded.type !== 'refresh') {
    trackInvalidToken(req.ip);
    return res.status(401).json({ error: 'Invalid refresh token' });
  }

  blacklistToken(token);

  const newToken = jwt.sign(
    { sub: decoded.sub, type: 'access', jti: crypto.randomBytes(16).toString('hex'), iat: Math.floor(Date.now() / 1000) },
    ACTUAL_SECRET,
    { expiresIn: JWT_EXPIRY, issuer: JWT_ISSUER, audience: JWT_AUDIENCE }
  );
  const newRefreshToken = jwt.sign(
    { sub: decoded.sub, type: 'refresh', jti: crypto.randomBytes(16).toString('hex'), iat: Math.floor(Date.now() / 1000) },
    ACTUAL_SECRET,
    { expiresIn: JWT_REFRESH_EXPIRY, issuer: JWT_ISSUER, audience: JWT_AUDIENCE }
  );

  res.json({ success: true, token: newToken, refreshToken: newRefreshToken });
}

export function logout(req, res) {
  if (req.token) {
    blacklistToken(req.token);
    audit.auth.logout(req.user?.sub, req);
  }
  res.json({ success: true, message: 'Logged out successfully' });
}
