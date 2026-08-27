/**
 * Jobs routes — CRUD for scrape jobs.
 */
import { Router } from 'express';
import { db, requireAuth, safeError, logger } from '../shared';

const router = Router();

// GET /api/jobs
router.get('/jobs', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const limit = parseInt(req.query.limit as string) || 50;
        const jobs = await db.getJobs(limit, userId);
        const coverageByJob = await db.getJobsCoverageSummary(jobs.map((job) => job.id));
        res.json({ data: jobs.map((job) => ({ ...job, coverage_summary: coverageByJob[job.id] || null })) });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

// GET /api/jobs/status/queue
router.get('/jobs/status/queue', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const status = await db.getQueueStatus(userId);
        res.json(status);
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

// GET /api/jobs/:id
router.get('/jobs/:id', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const job = await db.getJob(req.params.id);
        if (!job) return res.status(404).json({ error: 'Job không tồn tại' });
        if (job.user_id !== userId) return res.status(403).json({ error: 'Forbidden' });
        const [leads, coverage, cleaning] = await Promise.all([
            db.getLeadsByJob(req.params.id),
            db.getJobCoverage(req.params.id, job),
            db.getDataCleaningTasks(userId, req.params.id),
        ]);
        res.json({ job, leads, coverage, cleaning });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

// PUT /api/jobs/:id/pause
router.put('/jobs/:id/pause', async (req, res) => {
    const userId = await requireAuth(req, res);
    if (!userId) return;
    const job = await db.getJob(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job không tồn tại' });
    if (job.user_id !== userId) return res.status(403).json({ error: 'Forbidden' });
    if (job.status !== 'running') return res.status(400).json({ error: 'Job không đang chạy' });
    await db.updateJobStatus(req.params.id, 'paused');
    logger.info(`[Job] Paused: ${req.params.id} by user ${userId}`);
    res.json({ status: 'paused' });
});

// PUT /api/jobs/:id/resume
router.put('/jobs/:id/resume', async (req, res) => {
    const userId = await requireAuth(req, res);
    if (!userId) return;
    const job = await db.getJob(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job không tồn tại' });
    if (job.user_id !== userId) return res.status(403).json({ error: 'Forbidden' });
    if (job.status !== 'paused') return res.status(400).json({ error: 'Job không đang pause' });
    await db.updateJobStatus(req.params.id, 'running');
    logger.info(`[Job] Resumed: ${req.params.id} by user ${userId}`);
    res.json({ status: 'running' });
});

// PUT /api/jobs/:id/retry — chạy tiếp job bị gián đoạn/thất bại
router.put('/jobs/:id/retry', async (req, res) => {
    const userId = await requireAuth(req, res);
    if (!userId) return;
    const jobId = req.params.id;
    const job = await db.getJob(jobId);
    if (!job) return res.status(404).json({ error: 'Job không tồn tại' });
    if (job.user_id !== userId) return res.status(403).json({ error: 'Forbidden' });
    if (!['interrupted', 'failed', 'cancelled'].includes(job.status)) {
        return res.status(400).json({ error: 'Chỉ chạy tiếp job bị gián đoạn/thất bại/đã hủy' });
    }
    const result = await db.retryJob(jobId);
    await db.addAuditLog({ userId, action: 'job.retry', resourceType: 'scrape_job', resourceId: jobId, ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata: { previousStatus: job.status, resetTasks: result.resetTasks } });
    logger.info(`[Job] Retry queued: ${jobId} by user ${userId}, resetTasks=${result.resetTasks}`);
    res.json({ status: 'queued', jobId, resetTasks: result.resetTasks, message: 'Job đã được đưa lại hàng đợi để chạy tiếp' });
});

// PUT /api/jobs/:id/tasks/retry-failed
router.put('/jobs/:id/tasks/retry-failed', async (req, res) => {
    const userId = await requireAuth(req, res);
    if (!userId) return;
    const job = await db.getJob(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job không tồn tại' });
    if (job.user_id !== userId) return res.status(403).json({ error: 'Forbidden' });
    const count = await db.retryFailedSearchTasks(job.id);
    if (['interrupted', 'failed'].includes(job.status) && count > 0) await db.retryJob(job.id);
    await db.addAuditLog({ userId, action: 'coverage_tasks.retry_failed', resourceType: 'scrape_job', resourceId: job.id, ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata: { retried: count } });
    res.json({ success: true, retried: count, message: `Đã đưa ${count} task lỗi về hàng đợi` });
});

// PUT /api/jobs/:id/tasks/:taskId/retry
router.put('/jobs/:id/tasks/:taskId/retry', async (req, res) => {
    const userId = await requireAuth(req, res);
    if (!userId) return;
    const job = await db.getJob(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job không tồn tại' });
    if (job.user_id !== userId) return res.status(403).json({ error: 'Forbidden' });
    const ok = await db.retrySearchTask(job.id, req.params.taskId);
    if (!ok) return res.status(404).json({ error: 'Task không tồn tại' });
    if (['interrupted', 'failed'].includes(job.status)) await db.retryJob(job.id);
    await db.addAuditLog({ userId, action: 'coverage_task.retry', resourceType: 'search_task', resourceId: req.params.taskId, ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata: { jobId: job.id } });
    res.json({ success: true, message: 'Task đã được đưa lại hàng đợi' });
});

// PUT /api/jobs/:id/tasks/:taskId/skip
router.put('/jobs/:id/tasks/:taskId/skip', async (req, res) => {
    const userId = await requireAuth(req, res);
    if (!userId) return;
    const job = await db.getJob(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job không tồn tại' });
    if (job.user_id !== userId) return res.status(403).json({ error: 'Forbidden' });
    const ok = await db.skipSearchTask(job.id, req.params.taskId);
    if (!ok) return res.status(404).json({ error: 'Task không tồn tại' });
    await db.addAuditLog({ userId, action: 'coverage_task.skip', resourceType: 'search_task', resourceId: req.params.taskId, ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata: { jobId: job.id } });
    res.json({ success: true, message: 'Đã bỏ qua task' });
});

// PUT /api/jobs/:id/stop
router.put('/jobs/:id/stop', async (req, res) => {
    const userId = await requireAuth(req, res);
    if (!userId) return;
    const jobId = req.params.id;
    const job = await db.getJob(jobId);
    if (!job) return res.status(404).json({ error: 'Job không tồn tại' });
    if (job.user_id !== userId) return res.status(403).json({ error: 'Forbidden' });
    await db.deleteLeadsByJob(jobId, userId);
    await db.updateJobStatus(jobId, 'cancelled');
    await db.addAuditLog({ userId, action: 'job.stop', resourceType: 'scrape_job', resourceId: jobId, ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata: { keyword: job.keyword, location: job.location } });
    logger.info(`[Job] Stopped & data deleted: ${jobId} by user ${userId}`);
    res.json({ status: 'cancelled', message: 'Job đã hủy, dữ liệu đã xóa' });
});

// DELETE /api/jobs/:id
router.delete('/jobs/:id', async (req, res) => {
    const userId = await requireAuth(req, res);
    if (!userId) return;
    const jobId = req.params.id;
    try {
        const job = await db.getJob(jobId);
        if (!job) return res.status(404).json({ error: 'Job không tồn tại' });
        if (job.user_id !== userId) return res.status(403).json({ error: 'Forbidden' });
        await db.deleteLeadsByJob(jobId, userId);
        await db.addAuditLog({ userId, action: 'job.delete', resourceType: 'scrape_job', resourceId: jobId, ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata: { keyword: job.keyword, location: job.location, status: job.status } });
        await db.getClient().from('scrape_jobs').delete().eq('id', jobId).eq('user_id', userId);
        logger.info(`[Job] 🗑 Deleted job + leads: ${jobId} by user ${userId}`);
        res.json({ success: true, message: 'Job và dữ liệu đã xóa vĩnh viễn' });
    } catch (e) {
        res.status(500).json({ error: safeError(e) });
    }
});

export default router;
