import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import compression from 'compression';
import morgan from 'morgan';
import express from 'express';
import { logEvent } from '../services/auditLog.js';

export const helmetConfig = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://accounts.google.com", "https://checkout.razorpay.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:", "https://*.googleusercontent.com"],
      connectSrc: ["'self'", "https://oauth2.googleapis.com", "https://api.razorpay.com"],
      frameSrc: ["'self'", "https://accounts.google.com", "https://api.razorpay.com"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: [],
      formAction: ["'self'"],
      baseUri: ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: { policy: "require-corp" },
  crossOriginResourcePolicy: { policy: "cross-origin" },
  strictTransportSecurity: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  xssFilter: true,
  noSniff: true,
  ieNoOpen: true,
  hidePoweredBy: true,
  permissionsPolicy: {
    directives: {
      camera: ['()'],
      microphone: ['()'],
      geolocation: ['()'],
      payment: ['()'],
      usb: ['()'],
      magnetometer: ['()'],
      accelerometer: ['()'],
      gyroscope: ['()'],
      displayCapture: ['()'],
      documentDomain: ['()'],
    },
  },
});

export const compressionMiddleware = compression({
  level: 6,
  threshold: 1024,
});

export const requestSizeLimit = express.json({ limit: '500kb' });

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many authentication attempts. Please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logEvent('WARN', 'security', 'rate_limit_triggered', { endpoint: req.originalUrl, ip: req.ip, limiter: 'auth' });
    res.status(429).json({ error: 'Too many authentication attempts. Please try again after 15 minutes.' });
  },
});

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  message: { error: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logEvent('WARN', 'security', 'rate_limit_triggered', { endpoint: req.originalUrl, ip: req.ip, limiter: 'api' });
    res.status(429).json({ error: 'Too many requests. Please try again later.' });
  },
});

export const qrRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { error: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const verifyRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { error: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const paymentRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { error: 'Too many payment requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const adminLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 50,
  message: { error: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const publicMenuLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  message: { error: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const searchLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { error: 'Too many search requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { error: 'Too many password reset attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const sanitizeRequest = (req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    for (const key in req.body) {
      if (typeof req.body[key] === 'string') {
        req.body[key] = req.body[key].replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').replace(/\0/g, '');
      }
    }
  }
  next();
};

export const requestLogger = morgan('combined', {
  skip: (req, res) => res.statusCode < 400,
});

export const errorHandler = (err, req, res, next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body too large' });
  }
  if (err.type === 'entity.parse.failed') {
    logEvent('WARN', 'api_hardening', 'malformed_json', { endpoint: req.originalUrl, ip: req.ip });
    return res.status(400).json({ error: 'Invalid JSON in request body' });
  }
  const statusCode = err.status || err.statusCode || 500;
  const message = statusCode === 500 ? 'Internal server error' : err.message;
  if (statusCode === 500) {
    logEvent('ERROR', 'api_hardening', 'unhandled_error', { endpoint: req.originalUrl, method: req.method, ip: req.ip });
    console.error('[Error Handler]', err.message || err);
  }
  res.status(statusCode).json({ error: message });
};
