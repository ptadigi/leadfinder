import { Router } from 'express';
import { db, requireAuth, safeError } from '../shared';

const router = Router();

router.get('/audit-logs', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const logs = await db.getAuditLogs(userId, {
            action: req.query.action ? String(req.query.action) : undefined,
            resourceType: req.query.resourceType ? String(req.query.resourceType) : undefined,
            limit: req.query.limit ? Number(req.query.limit) : 100,
        });
        res.json({ logs });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

export default router;
