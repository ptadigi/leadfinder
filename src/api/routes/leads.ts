/**
 * Leads + Stats routes.
 * FIX C3: DB-level pagination via getLeadsPaginated().
 */
import { Router } from 'express';
import { db, requireAuth, safeError } from '../shared';
import { analyzeLeadQuality } from '../../utils/lead-quality';
import { findDuplicateGroups } from '../../services/duplicate-merge';

const router = Router();

// GET /api/leads — paginated
router.get('/leads', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;

        const keyword = req.query.keyword as string;
        const search = req.query.search as string;
        const jobId = req.query.jobId as string;
        const page = parseInt(req.query.page as string) || 1;
        const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
        const hasPhone = req.query.hasPhone === 'true';
        const hasEmail = req.query.hasEmail === 'true';
        const qualityLabel = req.query.qualityLabel as string | undefined;
        const phoneType = req.query.phoneType as string | undefined;
        const sortBy = req.query.sortBy as string | undefined;
        const sortOrder = req.query.sortOrder === 'asc' ? 'asc' : 'desc';

        const offset = (page - 1) * limit;
        const result = await db.getLeadsPaginated(userId, { keyword, search, jobId, hasPhone, hasEmail, qualityLabel, phoneType, offset, limit, sortBy, sortOrder });

        if (jobId) {
            const job = await db.getJob(jobId);
            if (!job || job.user_id !== userId) {
                return res.status(403).json({ error: 'Forbidden' });
            }
        }

        const data = result.data.map((lead) => {
            const quality = analyzeLeadQuality(lead);
            return {
                ...lead,
                quality_score: quality.score,
                quality_label: quality.label,
                phone_type: quality.phoneType,
                phone_status: quality.phoneStatus,
                email_status: quality.emailStatus,
                quality_reasons: quality.reasons,
                quality_breakdown: quality.breakdown,
            };
        });

        res.json({
            data,
            pagination: { page, limit, total: result.total, pages: Math.ceil(result.total / limit) },
        });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

// GET /api/leads/duplicates — duplicate merge suggestions
router.get('/leads/duplicates', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const leads = await db.getAll(userId, 10000);
        const groups = findDuplicateGroups(leads).slice(0, 200);
        res.json({ groups, total: groups.length });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

// POST /api/leads/merge — merge duplicate leads into primary
router.post('/leads/merge', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const primaryId = Number(req.body.primaryId);
        const duplicateIds = Array.isArray(req.body.duplicateIds) ? req.body.duplicateIds.map(Number).filter(Boolean) : [];
        if (!primaryId || duplicateIds.length === 0) return res.status(400).json({ error: 'primaryId và duplicateIds là bắt buộc' });
        const result = await db.mergeDuplicateLeads(userId, primaryId, duplicateIds);
        await db.addAuditLog({ userId, action: 'leads.merge_duplicates', resourceType: 'lead', resourceId: String(primaryId), ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata: { merged: result.merged } });
        res.json({ success: true, ...result });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

// DELETE /api/leads — bulk delete
router.delete('/leads', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const { ids } = req.body;
        if (!ids || !Array.isArray(ids)) return res.status(400).json({ error: 'ids required' });
        await db.deleteLeads(ids, userId);
        res.json({ success: true, deleted: ids.length });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

// GET /api/stats — aggregated stats for current user
router.get('/stats', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const stats = await db.getAggregatedStats(userId);
        res.json(stats);
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

export default router;
