import jwt from 'jsonwebtoken';
import prisma from '../db/index.js';
import { parseUserAgent } from '../utils/uaParser.js';

const OWNER_JWT_SECRET = process.env.OWNER_JWT_SECRET || 'fallback_owner_jwt_secret_3026_goorder';
const STEP_UP_EXPIRY_SECONDS = 180; // 3 minutes

/**
 * Generate a short-lived Step-Up Token for critical operations.
 * Must pass Password + TOTP challenge before calling this.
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
    { expiresIn: `${STEP_UP_EXPIRY_SECONDS}s` }
  );
}

/**
 * Middleware: requireStepUpToken
 * Enforces that X-Owner-StepUp-Token is present, valid, and matches current session.
 */
export async function requireStepUpToken(req, res, next) {
  const token = req.headers['x-owner-stepup-token'];

  if (!token) {
    return res.status(403).json({
      error: 'Step-Up Authentication Required',
      code: 'STEP_UP_REQUIRED',
      message: 'This critical operation requires re-authentication. Please verify your password and MFA code.',
    });
  }

  try {
    const decoded = jwt.verify(token, OWNER_JWT_SECRET);

    if (decoded.type !== 'step_up') {
      return res.status(403).json({ error: 'Invalid step-up token type', code: 'STEP_UP_INVALID' });
    }

    // Session must match current active owner session
    if (!req.ownerSession || decoded.sessionId !== req.ownerSession.id) {
      return res.status(403).json({ error: 'Step-up token session mismatch', code: 'STEP_UP_SESSION_MISMATCH' });
    }

    // Verify session is not revoked
    const session = await prisma.ownerSession.findUnique({ where: { id: decoded.sessionId } });
    if (!session || session.revoked) {
      return res.status(403).json({ error: 'Session has been revoked', code: 'SESSION_REVOKED' });
    }

    req.stepUpDecoded = decoded;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(403).json({
        error: 'Step-up token has expired (3 minute window)',
        code: 'STEP_UP_EXPIRED',
        message: 'Please re-authenticate to perform this critical action.',
      });
    }
    return res.status(403).json({ error: 'Invalid step-up token', code: 'STEP_UP_INVALID' });
  }
}
