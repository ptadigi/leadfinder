/**
 * Health check route — no auth required.
 * FIX C2b: Uses lightweight db.count() instead of loading all leads.
 */
import { Router } from 'express';
import { db, logger } from '../shared';

const router = Router();

router.get('/health', async (_req, res) => {
    const memUsage = process.memoryUsage();
    const uptime = process.uptime();

    let dbStatus = 'disconnected';
    try {
        await db.count();
        dbStatus = 'connected';
    } catch {
        dbStatus = 'error';
    }

    const health = {
        status: dbStatus === 'connected' ? 'healthy' : 'degraded',
        timestamp: new Date().toISOString(),
        uptime: Math.floor(uptime),
        version: process.env.npm_package_version || '1.0.0',
        node: process.version,
        memory: {
            rss: Math.round(memUsage.rss / 1024 / 1024) + 'MB',
            heap: Math.round(memUsage.heapUsed / 1024 / 1024) + 'MB',
        },
        database: dbStatus,
    };

    res.status(dbStatus === 'connected' ? 200 : 503).json(health);
});

export default router;
