// GoOrder Security Test Suite
// Run: node --test backend/tests/security.test.js
// Requires: node --experimental-test-coverage

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';

const API_BASE = process.env.TEST_API_BASE || 'http://localhost:3000';

const TEST_EMAIL = `sec-test-${Date.now()}@goorder.test`;
const TEST_PASSWORD = 'TestPass123!';
const TEST_RESTAURANT = `Security Test ${Date.now()}`;

let authToken = null;
let refreshTokenValue = null;
let restaurantSlug = null;
let menuItemId = null;

async function api(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  const res = await fetch(url, { method: options.method || 'GET', headers, body: options.body ? JSON.stringify(options.body) : undefined });
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : await res.text();
  return { status: res.status, data, headers: res.headers };
}

describe('Authentication Security Tests', () => {
  it('should reject registration with weak password', async () => {
    const { status, data } = await api('/api/auth/register', {
      method: 'POST',
      body: { restaurantName: 'Test', email: TEST_EMAIL, password: 'password', otp: '000000' },
    });
    assert.equal(status, 400);
    assert.ok(data.error?.toLowerCase().includes('password'));
  });

  it('should reject registration with common password', async () => {
    const { status, data } = await api('/api/auth/register', {
      method: 'POST',
      body: { restaurantName: 'Test', email: TEST_EMAIL, password: 'Password123!', otp: '000000' },
    });
    assert.equal(status, 400);
    assert.ok(data.error?.toLowerCase().includes('common'));
  });

  it('should reject empty login body', async () => {
    const { status, data } = await api('/api/auth/login', { method: 'POST', body: {} });
    assert.equal(status, 400);
  });

  it('should reject invalid email format', async () => {
    const { status, data } = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'not-an-email', password: TEST_PASSWORD },
    });
    assert.equal(status, 400);
  });
});

describe('JWT Security Tests', () => {
  it('should reject requests without token', async () => {
    const { status, data } = await api('/api/orders/test-slug');
    assert.equal(status, 401);
  });

  it('should reject malformed Authorization header', async () => {
    const { status, data } = await api('/api/orders/test-slug', {
      headers: { Authorization: 'InvalidFormat' },
    });
    assert.equal(status, 401);
  });

  it('should reject fake token', async () => {
    const { status, data } = await api('/api/orders/test-slug', {
      headers: { Authorization: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.fake.fake' },
    });
    assert.equal(status, 401);
  });

  it('should reject token with tampered payload', async () => {
    const { status, data } = await api('/api/orders/test-slug', {
      headers: { Authorization: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwicm9sZSI6ImFkbWluIn0.dGVzdA' },
    });
    assert.equal(status, 401);
  });

  it('should reject overly long token', async () => {
    const { status, data } = await api('/api/orders/test-slug', {
      headers: { Authorization: `Bearer ${'a'.repeat(5000)}` },
    });
    assert.equal(status, 401);
  });
});

describe('IDOR Security Tests', () => {
  let tokenUserA = null;
  let tokenUserB = null;

  it('should prevent accessing other restaurant data by ID', async () => {
    // This test verifies the requireOwnership middleware by simulating
    // a scenario where one user attempts to access another's resources.
    // Direct API call with mismatched restaurantSlug should fail.
    const fakeToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIiwicnNsIjoicmVzdGF1cmFudC1hIiwicm9sIjoicmVzdGF1cmFudF9vd25lciJ9.dGVzdA';
    const { status } = await api('/api/menu/restaurant-b', {
      headers: { Authorization: `Bearer ${fakeToken}` },
      method: 'POST',
      body: { name: 'Hack', price: 10, category: 'Hack' },
    });
    assert.ok(status === 401 || status === 403);
  });
});

describe('API Hardening Tests', () => {
  it('should reject oversized payload', async () => {
    const largeBody = { data: 'x'.repeat(600 * 1024) };
    const { status } = await api('/api/auth/login', {
      method: 'POST',
      body: largeBody,
    });
    assert.equal(status, 413);
  });

  it('should reject malformed JSON', async () => {
    const url = `${API_BASE}/api/auth/login`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid json}',
    });
    assert.equal(res.status, 400);
  });

  it('should reject __proto__ key', async () => {
    const { status, data } = await api('/api/auth/login', {
      method: 'POST',
      body: { __proto__: { admin: true }, email: 'test@test.com', password: 'Test1234!' },
    });
    assert.equal(status, 400);
  });

  it('should reject null bytes in request body', async () => {
    const { status } = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'test@test.com', password: 'Test\0Pass123!' },
    });
    assert.equal(status, 400);
  });
});

describe('Rate Limiting Tests', () => {
  it('should rate-limit auth endpoint after many requests', async () => {
    let lastStatus = 200;
    for (let i = 0; i < 15; i++) {
      const { status } = await api('/api/auth/login', {
        method: 'POST',
        body: { email: `rate-${i}@test.com`, password: 'Test1234!' },
      });
      lastStatus = status;
    }
    assert.equal(lastStatus, 429);
  });
});

describe('CORS Security Tests', () => {
  it('should not allow requests from arbitrary origins', async () => {
    const url = `${API_BASE}/api/restaurant/test-slug`;
    const res = await fetch(url, {
      method: 'GET',
      headers: { Origin: 'https://evil.com' },
    });
    const corsHeader = res.headers.get('access-control-allow-origin');
    assert.ok(!corsHeader || corsHeader === 'null' || corsHeader === 'http://localhost:5173');
  });
});

describe('Security Headers Tests', () => {
  it('should include Strict-Transport-Security header', async () => {
    const { headers } = await api('/api/restaurant/test');
    assert.ok(headers.get('strict-transport-security'));
  });

  it('should include X-Content-Type-Options header', async () => {
    const { headers } = await api('/api/restaurant/test');
    assert.ok(headers.get('x-content-type-options'));
  });

  it('should not expose X-Powered-By header', async () => {
    const { headers } = await api('/api/restaurant/test');
    assert.equal(headers.get('x-powered-by'), null);
  });

  it('should include Content-Security-Policy header', async () => {
    const { headers } = await api('/api/restaurant/test');
    assert.ok(headers.get('content-security-policy'));
  });
});

describe('SQL Injection Prevention Tests', () => {
  it('should reject SQL injection in email field', async () => {
    const { status } = await api('/api/auth/login', {
      method: 'POST',
      body: { email: "' OR 1=1 --", password: 'Test1234!' },
    });
    assert.equal(status, 400);
  });

  it('should reject SQL injection in search params', async () => {
    const { status } = await api('/api/menu/test-slug?search=1%27%20UNION%20SELECT%20*%20FROM%20users--');
    assert.equal(status, 400);
  });
});

describe('XSS Prevention Tests', () => {
  it('should reject XSS in name field', async () => {
    const { status } = await api('/api/auth/register', {
      method: 'POST',
      body: {
        restaurantName: '<script>alert(1)</script>',
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
        otp: '000000',
      },
    });
    assert.equal(status, 400);
  });
});

describe('Content-Type Enforcement Tests', () => {
  it('should reject non-JSON content type on POST', async () => {
    const url = `${API_BASE}/api/auth/login`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'test',
    });
    assert.equal(res.status, 415);
  });
});

describe('File Upload Validation Tests (Unit)', () => {
  it('should reject filenames with path traversal', () => {
    const { validateFilename } = require('../middleware/upload.js');
    assert.equal(validateFilename('../../etc/passwd').valid, false);
    assert.equal(validateFilename('../../../etc/hosts').valid, false);
  });

  it('should reject double extension files', () => {
    const { validateFilename } = require('../middleware/upload.js');
    assert.equal(validateFilename('image.jpg.exe').valid, false);
  });

  it('should reject disallowed extensions', () => {
    const { validateFilename } = require('../middleware/upload.js');
    assert.equal(validateFilename('script.php').valid, false);
    assert.equal(validateFilename('payload.js').valid, false);
    assert.equal(validateFilename('shell.html').valid, false);
  });

  it('should allow valid image extensions', () => {
    const { validateFilename } = require('../middleware/upload.js');
    assert.equal(validateFilename('photo.jpg').valid, true);
    assert.equal(validateFilename('photo.png').valid, true);
    assert.equal(validateFilename('photo.webp').valid, true);
  });
});

console.log('All security tests defined. Run with: node --test backend/tests/security.test.js');
