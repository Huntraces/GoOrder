import { Router } from 'express';
import os from 'os';
import prisma from '../../db/index.js';
import { authenticateOwner } from '../../middleware/ownerAuth.js';

const router = Router();

router.get('/', authenticateOwner, async (req, res) => {
  try {
    const memoryUsage = process.memoryUsage();
    const cpus = os.cpus();
    const freeMem = os.freemem();
    const totalMem = os.totalmem();
    const uptime = Math.round(process.uptime());

    // DB Ping test
    const startTime = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const dbLatencyMs = Date.now() - startTime;

    res.json({
      success: true,
      health: {
        status: 'HEALTHY',
        nodeVersion: process.version,
        uptimeSeconds: uptime,
        dbLatencyMs,
        memory: {
          rssMb: Math.round(memoryUsage.rss / (1024 * 1024)),
          heapTotalMb: Math.round(memoryUsage.heapTotal / (1024 * 1024)),
          heapUsedMb: Math.round(memoryUsage.heapUsed / (1024 * 1024)),
          systemFreeMb: Math.round(freeMem / (1024 * 1024)),
          systemTotalMb: Math.round(totalMem / (1024 * 1024)),
        },
        cpu: {
          cores: cpus.length,
          model: cpus[0]?.model || 'Generic CPU',
          loadAvg: os.loadavg(),
        }
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'System health check failed' });
  }
});

export default router;
