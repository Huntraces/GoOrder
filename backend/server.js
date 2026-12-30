import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { seedDatabase } from './db/seed.js';
import { helmetConfig, compressionMiddleware, sanitizeRequest, errorHandler, authLimiter, apiLimiter, paymentRateLimit, requestLogger, publicMenuLimiter } from './middleware/security.js';
import { rejectNullBytes, rejectDuplicateParams, preventPrototypePollution, enforceContentType } from './middleware/apiHardening.js';
import { verifyEmailConfig } from './services/emailService.js';

import authRoutes from './routes/auth.routes.js';
import restaurantRoutes from './routes/restaurant.routes.js';
import menuRoutes from './routes/menu.routes.js';
import tablesRoutes from './routes/tables.routes.js';
import ordersRoutes from './routes/orders.routes.js';
import staffRoutes from './routes/staff.routes.js';
import waiterRoutes from './routes/waiter.routes.js';
import deliveryRoutes from './routes/delivery.routes.js';
import partnerRoutes from './routes/partner.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import subscriptionRoutes from './routes/subscription.routes.js';
import schedulerRoutes from './routes/scheduler.routes.js';
import webhookRoutes from './routes/webhook.routes.js';

import { seedSingleOwnerAccount } from './services/ownerAuthService.js';
import ownerAuthRoutes from './routes/owner/owner.auth.routes.js';
import ownerAnalyticsRoutes from './routes/owner/owner.analytics.routes.js';
import ownerRestaurantRoutes from './routes/owner/owner.restaurants.routes.js';
import ownerSubRoutes from './routes/owner/owner.subscriptions.routes.js';
import ownerFlagRoutes from './routes/owner/owner.flags.routes.js';
import ownerSettingRoutes from './routes/owner/owner.settings.routes.js';
import ownerHealthRoutes from './routes/owner/owner.health.routes.js';
import ownerSecurityRoutes from './routes/owner/owner.security.routes.js';
import ownerPlansRoutes from './routes/owner/owner.plans.routes.js';
import { ownerApiLimiter } from './middleware/ownerSecurity.js';
import { checkOwnerAccessGuard } from './middleware/ownerAuth.js';

process.on('unhandledRejection', (reason) => {
  const msg = String(reason?.message || reason);
  const isNeonNoise =
    msg.includes('ConnectionReset') ||
    msg.includes('Connection reset') ||
    msg.includes('connect ECONNREFUSED') ||
    msg.includes('P1017') ||
    msg.includes('P1001');
  if (!isNeonNoise) {
    console.error('[Unhandled Rejection]', reason);
  }
});

process.on('uncaughtException', (err) => {
  const msg = String(err?.message || err);
  const isNeonNoise =
    msg.includes('ConnectionReset') ||
    msg.includes('Connection reset') ||
    msg.includes('connect ECONNREFUSED');
  if (!isNeonNoise) {
    console.error('[Uncaught Exception]', err);
  }
});

const app = express();
const server = createServer(app);

const ALLOWED_ORIGINS = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(',').map(s => s.trim())
  : ['http://localhost:5173', 'http://localhost:3000'];

const ADMIN_ORIGINS = process.env.ADMIN_FRONTEND_URL
  ? process.env.ADMIN_FRONTEND_URL.split(',').map(s => s.trim())
  : ALLOWED_ORIGINS;

const DEV_LAN_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/;

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.includes(origin) || ADMIN_ORIGINS.includes(origin) || ALLOWED_ORIGINS.includes('*')) {
    return true;
  }
  if (process.env.NODE_ENV !== 'production') {
    return DEV_LAN_ORIGIN_RE.test(origin);
  }
  return false;
}

const io = new Server(server, {
  cors: {
    origin: function (origin, callback) {
      callback(null, isAllowedOrigin(origin));
    },
    methods: ['GET', 'POST'],
    credentials: true,
  }
});

app.set('trust proxy', 1);
app.use(helmetConfig);
app.use(compressionMiddleware);
app.use(requestLogger);

const corsMiddleware = cors({
  origin: function (origin, callback) {
    callback(null, isAllowedOrigin(origin));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'x-table-token',
    'x-owner-stepup-token',
    'x-device-id',
    'x-browser',
    'x-os',
    'x-screen-resolution',
    'x-timezone'
  ],
  credentials: true,
});

app.use(corsMiddleware);
app.use(express.json({ limit: '10mb' }));
app.use(rejectNullBytes);
app.use(rejectDuplicateParams);
app.use(preventPrototypePollution);
app.use(sanitizeRequest);
app.use(enforceContentType(['application/json']));

app.set('io', io);

io.on('connection', (socket) => {
  socket.on('join-order', (orderId) => {
    socket.join(`order-${orderId}`);
  });
});

seedDatabase().catch((err) => {
  const msg = String(err?.message || err);
  if (!msg.includes('already seeded') && !msg.includes('ConnectionReset')) {
    console.error('[Seed Error]', msg);
  }
});

// Seed root owner account on server startup
seedSingleOwnerAccount().catch(err => console.error('[Owner Seed Failed]', err));

// Dynamic robots.txt disallow rule for Platform Owner subdomain
app.get('/robots.txt', (req, res, next) => {
  const host = req.headers.host || '';
  if (host.includes('chef') || req.originalUrl.includes('chef')) {
    res.type('text/plain');
    return res.send("User-agent: *\nDisallow: /");
  }
  next();
});

const ownerSecurityHeaders = (req, res, next) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  next();
};

// ─────────────────────────────────────────────
//  Platform Owner Routes (chef.goorder.in)
// ─────────────────────────────────────────────
app.use('/api/owner/auth', ownerSecurityHeaders, ownerAuthRoutes);
app.use('/api/owner/analytics', ownerSecurityHeaders, ownerApiLimiter, checkOwnerAccessGuard, ownerAnalyticsRoutes);
app.use('/api/owner/restaurants', ownerSecurityHeaders, ownerApiLimiter, checkOwnerAccessGuard, ownerRestaurantRoutes);
app.use('/api/owner/subscriptions', ownerSecurityHeaders, ownerApiLimiter, checkOwnerAccessGuard, ownerSubRoutes);
app.use('/api/owner/plans', ownerSecurityHeaders, ownerApiLimiter, checkOwnerAccessGuard, ownerPlansRoutes);
app.use('/api/owner/flags', ownerSecurityHeaders, ownerApiLimiter, checkOwnerAccessGuard, ownerFlagRoutes);
app.use('/api/owner/settings', ownerSecurityHeaders, ownerApiLimiter, checkOwnerAccessGuard, ownerSettingRoutes);
app.use('/api/owner/health', ownerSecurityHeaders, ownerApiLimiter, checkOwnerAccessGuard, ownerHealthRoutes);
app.use('/api/owner/security', ownerSecurityHeaders, ownerApiLimiter, checkOwnerAccessGuard, ownerSecurityRoutes);

app.use('/api/auth', (req, res, next) => {
  if (req.path === '/login' || req.path === '/google-login') return next();
  return authLimiter(req, res, next);
});
app.use('/api/auth', authRoutes);
app.use('/api/restaurant', apiLimiter, restaurantRoutes);
app.use('/api/menu', publicMenuLimiter, menuRoutes);
app.use('/api/tables', apiLimiter, tablesRoutes);
app.use('/api/orders', apiLimiter, ordersRoutes);
app.use('/api/staff', apiLimiter, staffRoutes);
app.use('/api/waiter-requests', apiLimiter, waiterRoutes);
app.use('/api/delivery', apiLimiter, deliveryRoutes);
app.use('/api/partner', apiLimiter, partnerRoutes);
app.use('/api/payment', paymentRateLimit, paymentRoutes);
app.use('/api/subscriptions', apiLimiter, subscriptionRoutes);
app.use('/api/scheduler', apiLimiter, schedulerRoutes);
app.use('/api/webhook', webhookRoutes);

app.use(errorHandler);

const BASE_PORT = Number(process.env.PORT) || 3000;

function startServer(port) {
  function onError(err) {
    server.removeListener('error', onError);
    if (err.code === 'EADDRINUSE') {
      console.warn(`Port ${port} is already in use — trying port ${port + 1}...`);
      startServer(port + 1);
    } else {
      console.error('[Server Error]', err);
    }
  }

  // server.once('error', onError);
  // server.listen(port, () => {
  //   server.removeListener('error', onError);
  //   console.log(`Backend server running on http://localhost:${port}`);
  // });

  server.listen(port, '0.0.0.0', () => {
  server.removeListener('error', onError);
  console.log(`Backend server running on http://0.0.0.0:${port}`);
});
}

verifyEmailConfig().then(result => {
  if (!result.ok) {
    console.warn(`[EMAIL] SMTP not available: ${result.error}. OTP emails will fail.`);
  } else {
    console.log('[EMAIL] SMTP configuration verified.');
  }
});

startServer(BASE_PORT);

function gracefulShutdown(signal) {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  server.close(() => {
    console.log('Closed remaining connections.');
    process.exit(0);
  });
  setTimeout(() => {
    console.error('Forced shutdown after 30s.');
    process.exit(1);
  }, 30000);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// trigger watch reload

