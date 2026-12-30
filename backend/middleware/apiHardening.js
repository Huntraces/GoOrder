import { logEvent } from '../services/auditLog.js';

const MAX_CONTENT_LENGTH = 512 * 1024;
const nullBytePattern = /\0/g;

export function rejectUnknownFields(allowedFields) {
  return (req, res, next) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return next();
    }
    const unknownFields = Object.keys(req.body).filter(k => !allowedFields.includes(k));
    if (unknownFields.length > 0) {
      logEvent('WARN', 'api_hardening', 'unknown_fields_rejected', {
        fields: unknownFields,
        endpoint: req.originalUrl,
        method: req.method,
        ip: req.ip,
      });
      return res.status(400).json({ error: 'Unexpected fields in request' });
    }
    next();
  };
}

export function rejectNullBytes(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    for (const key in req.body) {
      if (typeof req.body[key] === 'string' && nullBytePattern.test(req.body[key])) {
        logEvent('WARN', 'api_hardening', 'null_byte_rejected', {
          field: key,
          endpoint: req.originalUrl,
          ip: req.ip,
        });
        return res.status(400).json({ error: 'Invalid content detected' });
      }
    }
  }
  if (req.query) {
    for (const key in req.query) {
      if (typeof req.query[key] === 'string' && nullBytePattern.test(req.query[key])) {
        return res.status(400).json({ error: 'Invalid content detected' });
      }
    }
  }
  if (req.params) {
    for (const key in req.params) {
      if (typeof req.params[key] === 'string' && nullBytePattern.test(req.params[key])) {
        return res.status(400).json({ error: 'Invalid content detected' });
      }
    }
  }
  next();
}

export function rejectDuplicateParams(req, res, next) {
  const raw = req.originalUrl.split('?')[1];
  if (raw) {
    const params = raw.split('&');
    const seen = new Set();
    for (const p of params) {
      const key = p.split('=')[0];
      if (seen.has(key)) {
        return res.status(400).json({ error: 'Duplicate parameters not allowed' });
      }
      seen.add(key);
    }
  }
  next();
}

export function enforceContentType(allowedTypes) {
  return (req, res, next) => {
    if (['POST', 'PUT', 'PATCH'].includes(req.method) && req.headers['content-type']) {
      const ct = req.headers['content-type'].split(';')[0].trim();
      if (!allowedTypes.includes(ct)) {
        logEvent('WARN', 'api_hardening', 'content_type_mismatch', {
          expected: allowedTypes,
          received: ct,
          endpoint: req.originalUrl,
          ip: req.ip,
        });
        return res.status(415).json({ error: 'Unsupported Content-Type' });
      }
    }
    next();
  };
}

export function preventPrototypePollution(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    const dangerous = ['__proto__', 'constructor', 'prototype'];
    for (const key of dangerous) {
      if (Object.prototype.hasOwnProperty.call(req.body, key)) {
        logEvent('WARN', 'api_hardening', 'prototype_pollution_attempt', {
          key,
          endpoint: req.originalUrl,
          ip: req.ip,
        });
        return res.status(400).json({ error: 'Invalid request' });
      }
    }
  }
  next();
}
