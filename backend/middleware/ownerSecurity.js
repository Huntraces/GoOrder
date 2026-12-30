import rateLimit from 'express-rate-limit';
import { logOwnerAction } from '../services/ownerAuditLog.js';

export const ownerAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many owner login attempts. Access temporarily restricted for 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logOwnerAction('RATE_LIMIT_TRIGGERED', 'security', 'WARN', { endpoint: req.originalUrl, ip: req.ip }, req);
    res.status(429).json({ error: 'Too many owner authentication attempts. Please try again after 15 minutes.' });
  },
});

export const ownerMfaLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: 'Too many invalid MFA attempts. Please wait 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logOwnerAction('MFA_RATE_LIMIT_TRIGGERED', 'security', 'WARN', { endpoint: req.originalUrl, ip: req.ip }, req);
    res.status(429).json({ error: 'Too many invalid MFA verification attempts. Please try again after 15 minutes.' });
  },
});

export const ownerApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  message: { error: 'Rate limit exceeded for owner control center.' },
  standardHeaders: true,
  legacyHeaders: false,
});
