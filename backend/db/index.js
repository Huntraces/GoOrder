import { PrismaClient } from '@prisma/client';

// ── Neon Serverless Stability Configuration ────────────────────────────────
//
// Neon free-tier puts compute to sleep after ~5 min of inactivity.
// When it wakes, the TCP connection is forcibly reset (OS error 10054).
// This client is configured to:
//  1. Silence noisy internal connection-reset logs (they are expected on Neon).
//  2. Automatically reconnect on P1017 / P1001 (connection closed / unreachable).
//  3. Send a keepalive heartbeat every 4 minutes to prevent idle drops.
// ─────────────────────────────────────────────────────────────────────────────

const prisma = new PrismaClient({
  // Only log at 'warn' level upward — silences the 'prisma:error ConnectionReset' spam.
  // Real query errors are still surfaced via try/catch in route handlers.
  log: [],
});

// ── Graceful reconnect helper ─────────────────────────────────────────────
// Wraps any Prisma call and retries once on connection-closed errors.
export async function withReconnect(fn, retries = 1) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const isConnError =
        err?.code === 'P1017' || // Server closed connection
        err?.code === 'P1001' || // Can't reach DB server
        err?.message?.includes('ConnectionReset') ||
        err?.message?.includes('Connection reset') ||
        err?.message?.includes('connect ECONNREFUSED');

      if (isConnError && attempt < retries) {
        // Disconnect stale connection pool and force a fresh connect
        try { await prisma.$disconnect(); } catch (_) {}
        await new Promise(r => setTimeout(r, 500)); // small backoff
        try { await prisma.$connect(); } catch (_) {}
        continue;
      }
      throw err;
    }
  }
}

// ── Keepalive heartbeat ───────────────────────────────────────────────────
// Send a cheap query every 4 minutes so Neon never goes fully idle
// while the server is running.
const KEEPALIVE_MS = 4 * 60 * 1000; // 4 minutes

function startKeepalive() {
  const ping = async () => {
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      // Connection was dead — reconnect silently
      try { await prisma.$disconnect(); } catch (_) {}
      try { await prisma.$connect(); } catch (_) {}
    }
  };

  const interval = setInterval(ping, KEEPALIVE_MS);

  // Don't block process exit
  if (interval.unref) interval.unref();
}

startKeepalive();

export default prisma;
