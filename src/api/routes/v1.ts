import { Router } from 'express';
import { SupabaseDB } from '../../storage/supabase-db';
import { ExcelExporter } from '../../storage/excel-exporter';
import { requireApiKey } from '../middleware/auth';
import { rateLimit, checkConcurrentJobs } from '../middleware/rate-limit';
import logger from '../../utils/logger';

/**
 * Public API v1 Routes
 * Tất cả routes yêu cầu API Key hoặc Supabase JWT authentication.
 * Rate limiting áp dụng per key.
 */

const router = Router();
const db = new SupabaseDB();

// Apply auth + rate limit cho tất cả /api/v1 routes
router.use(requireApiKey as any);
router.use(rateLimit as any);

// ===== Helper: Standard response format =====
function ok(res: any, data: any, meta?: any) {
    res.json({ success: true, data, meta: { ...meta, timestamp: Date.now() } });
}
function fail(res: any, code: string, message: string, status: number = 400) {
    res.status(status).json({ success: false, error: { code, message } });
}

// ===== POST /api/v1/scrape — Tạo scrape job (+ concurrent check) =====
router.post('/scrape', checkConcurrentJobs as any, async (req: any, res: any) => {
    const { keyword: rawKw, location: rawLoc, limit = 20, priority = 5, concurrency = 3 } = req.body;
    // SECURITY FIX [M3]: Sanitize inputs
    const keyword = rawKw ? String(rawKw).replace(/<[^>]*>/g, '').replace(/[<>"'`;(){}]/g, '').trim().substring(0, 200) : '';
    const location = rawLoc ? String(rawLoc).replace(/<[^>]*>/g, '').replace(/[<>"'`;(){}]/g, '').trim().substring(0, 200) : '';
    if (!keyword || !location) return fail(res, 'MISSING_PARAMS', 'Cần keyword và location');

    const limitNum = Math.min(parseInt(limit, 10) || 20, 200); // Tăng limit lên nếu cần, tạm giữ 200 cho safe
    const priorityNum = Math.max(1, Math.min(10, parseInt(priority, 10) || 5));
    const concurrencyNum = Math.max(1, Math.min(10, parseInt(concurrency as string, 10) || 3));

    const jobId = await db.createJob(keyword, location, limitNum, concurrencyNum, req.userId);
    logger.info(`[API v1] Job created by ${req.apiKey?.name || req.userId}: ${jobId} (limit: ${limitNum}, conc: ${concurrencyNum})`);

    ok(res, { jobId, status: 'pending', keyword, location, limit: limitNum, concurrency: concurrencyNum, priority: priorityNum });
});

// ===== GET /api/v1/jobs =====
router.get('/jobs', async (req: any, res: any) => {
    const limit = parseInt(req.query.limit || '50');
    const jobs = await db.getJobs(limit, req.userId);
    ok(res, jobs, { total: jobs.length });
});

// ===== GET /api/v1/jobs/:id =====
router.get('/jobs/:id', async (req: any, res: any) => {
    const job = await db.getJob(req.params.id);
    if (!job) return fail(res, 'NOT_FOUND', 'Job not found', 404);
    // BUG #4 FIX: Ownership check — user chỉ xem được job của mình
    if (job.user_id && req.userId && job.user_id !== req.userId) {
        return fail(res, 'FORBIDDEN', 'Bạn không có quyền truy cập job này', 403);
    }
    const leads = await db.getLeadsByJob(req.params.id);
    ok(res, { ...job, leadsCount: leads.length });
});

// ===== GET /api/v1/jobs/:id/stream =====
router.get('/jobs/:id/stream', async (req: any, res: any) => {
    const jobId = req.params.id;
    const job = await db.getJob(jobId);
    if (!job) return fail(res, 'NOT_FOUND', 'Job not found', 404);
    // SECURITY FIX [H9]: Ownership check — user chỉ stream được job của mình
    if (job.user_id && req.userId && job.user_id !== req.userId) {
        return fail(res, 'FORBIDDEN', 'Bạn không có quyền xem job này', 403);
    }

    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
    });

    let lastStatus = '';
    const poll = setInterval(async () => {
        const current = await db.getJob(jobId);
        if (!current) { clearInterval(poll); res.end(); return; }
        const snapshot = JSON.stringify({ status: current.status, progress: current.progress, leads_found: current.leads_found });
        if (snapshot !== lastStatus) {
            lastStatus = snapshot;
            res.write(`data: ${JSON.stringify(current)}\n\n`);
        } else {
            res.write(': heartbeat\n\n');
        }
        if (['completed', 'failed', 'cancelled'].includes(current.status)) {
            clearInterval(poll);
            res.end();
        }
    }, 2000);

    req.on('close', () => clearInterval(poll));
});

// ===== PUT /api/v1/jobs/:id/pause =====
router.put('/jobs/:id/pause', async (req: any, res: any) => {
    const job = await db.getJob(req.params.id);
    if (!job || job.status !== 'running') return fail(res, 'INVALID_STATE', 'Job is not running');
    // BUG #4 FIX: Ownership check
    if (job.user_id && req.userId && job.user_id !== req.userId) {
        return fail(res, 'FORBIDDEN', 'Bạn không có quyền thao tác job này', 403);
    }
    await db.updateJobStatus(req.params.id, 'paused');
    ok(res, { jobId: req.params.id, status: 'paused' });
});

// ===== PUT /api/v1/jobs/:id/resume =====
router.put('/jobs/:id/resume', async (req: any, res: any) => {
    const job = await db.getJob(req.params.id);
    if (!job || job.status !== 'paused') return fail(res, 'INVALID_STATE', 'Job is not paused');
    // BUG #4 FIX: Ownership check
    if (job.user_id && req.userId && job.user_id !== req.userId) {
        return fail(res, 'FORBIDDEN', 'Bạn không có quyền thao tác job này', 403);
    }
    await db.updateJobStatus(req.params.id, 'running');
    ok(res, { jobId: req.params.id, status: 'running' });
});

// ===== DELETE /api/v1/jobs/:id =====
router.delete('/jobs/:id', async (req: any, res: any) => {
    const job = await db.getJob(req.params.id);
    if (!job) return fail(res, 'NOT_FOUND', 'Job not found', 404);
    // BUG #4 FIX: Ownership check
    if (job.user_id && req.userId && job.user_id !== req.userId) {
        return fail(res, 'FORBIDDEN', 'Bạn không có quyền xóa job này', 403);
    }
    await db.deleteLeadsByJob(req.params.id, req.userId);
    await db.updateJobStatus(req.params.id, 'cancelled');
    ok(res, { jobId: req.params.id, status: 'cancelled' });
});

// ===== GET /api/v1/leads =====
router.get('/leads', async (req: any, res: any) => {
    const page = parseInt(req.query.page || '1');
    const limit = parseInt(req.query.limit || '50');
    const keyword = req.query.keyword || '';

    let leads = keyword ? await db.getByKeyword(keyword, req.userId) : await db.getAll(req.userId);
    if (req.query.hasPhone === 'true') leads = leads.filter((l: any) => l.phone);
    if (req.query.hasEmail === 'true') leads = leads.filter((l: any) => l.email);

    const total = leads.length;
    const start = (page - 1) * limit;
    ok(res, leads.slice(start, start + limit), { pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

// ===== GET /api/v1/leads/:id =====
router.get('/leads/:id', async (req: any, res: any) => {
    const leads = await db.getLeadsByIdsForUser([parseInt(req.params.id)], req.userId);
    if (!leads.length) return fail(res, 'NOT_FOUND', 'Lead not found', 404);
    // BUG #24 FIX: Ownership check — chỉ trả lead của user hiện tại
    const lead = leads[0] as any;
    if (lead.user_id !== req.userId) {
        return fail(res, 'FORBIDDEN', 'Bạn không có quyền xem lead này', 403);
    }
    ok(res, lead);
});

// ===== GET /api/v1/export =====
router.get('/export', async (req: any, res: any) => {
    try {
        const keyword = req.query.keyword || '';
        const exporter = new ExcelExporter();
        const leads = keyword ? await db.getByKeyword(keyword, req.userId) : await db.getAll(req.userId);
        if (leads.length === 0) return fail(res, 'NO_DATA', 'No leads to export');
        const filePath = await exporter.exportToExcel(leads);
        // SECURITY FIX [H8]: Cleanup file sau khi download
        res.download(filePath, (err: any) => {
            setTimeout(() => {
                try { require('fs').unlinkSync(filePath); } catch {}
            }, 5000);
        });
    } catch (e) {
        fail(res, 'EXPORT_FAILED', String(e), 500);
    }
});

// ===== GET /api/v1/stats =====
// BUG #8 FIX: Dùng aggregated stats thay vì load toàn bộ leads vào RAM
router.get('/stats', async (req: any, res: any) => {
    try {
        const stats = await db.getAggregatedStats(req.userId);
        ok(res, stats);
    } catch (e) {
        fail(res, 'STATS_FAILED', 'Không thể lấy thống kê', 500);
    }
});

// ===== POST /api/v1/auth/keys — Tạo API key (cho user hiện tại) =====
router.post('/auth/keys', async (req: any, res: any) => {
    const { name } = req.body;
    if (!name) return fail(res, 'MISSING_PARAMS', 'Cần name');
    // SECURITY FIX [H2]: Dùng tier từ user profile, KHÔNG cho client tự chọn tier
    const profile = await db.getProfile(req.userId);
    const userTier = profile?.tier || 'free';
    const key = await db.createApiKey(name, userTier, req.userId);
    ok(res, { key, name, tier: userTier });
});

// ===== GET /api/v1/auth/keys =====
router.get('/auth/keys', async (req: any, res: any) => {
    const keys = await db.getApiKeys(req.userId);
    ok(res, keys);
});

export default router;
