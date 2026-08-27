/**
 * Scrape routes — SSE streaming + job creation.
 */
import { randomBytes } from 'crypto';
import { Router } from 'express';
import { db, requireAuth, sanitizeInput, safeError, logger } from '../shared';
import { calculateAutoConcurrency } from '../../utils/auto-concurrency';
import { getPlans } from '../../settings';
import { validateBody, scrapeSchema } from '../middleware/validation';
import { Lead } from '../../models/lead';

const router = Router();
const sseTokens = new Map<string, { userId: string; expiresAt: number }>();

function cleanExpiredSseTokens(): void {
    const now = Date.now();
    for (const [token, value] of sseTokens.entries()) {
        if (value.expiresAt < now) sseTokens.delete(token);
    }
}

function getTierLimits(tier: string): { daily: number; concurrent: number } {
    if (tier === 'admin') return { daily: 9999, concurrent: 100 };
    const plans = getPlans();
    const plan = plans[tier];
    if (!plan) return { daily: 3, concurrent: 1 };
    return { daily: plan.daily_jobs, concurrent: plan.concurrent_jobs };
}

// POST /api/scrape/stream-token — short-lived token for SSE URL usage
router.post('/scrape/stream-token', async (req, res) => {
    const userId = await requireAuth(req, res);
    if (!userId) return;
    cleanExpiredSseTokens();
    const streamToken = randomBytes(32).toString('base64url');
    sseTokens.set(streamToken, { userId, expiresAt: Date.now() + 2 * 60 * 1000 });
    res.json({ token: streamToken, expiresIn: 120 });
});

// GET /api/scrape/stream — SSE real-time feed
router.get('/scrape/stream', async (req, res) => {
    const token = String(req.query.token || '');
    if (!token) { res.status(401).json({ error: 'Token required' }); return; }
    cleanExpiredSseTokens();
    const stored = sseTokens.get(token);
    sseTokens.delete(token);
    if (!stored || stored.expiresAt < Date.now()) { res.status(401).json({ error: 'Invalid or expired stream token' }); return; }
    const userId = stored.userId;

    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
    });

    const send = (data: any) => res.write(`data: ${JSON.stringify(data)}\n\n`);
    let trackedJobs: Record<string, { status: string; leadsSeen: number }> = {};

    const pollInterval = setInterval(async () => {
        try {
            const jobs = await db.getJobs(20, userId);
            for (const job of jobs) {
                const prev = trackedJobs[job.id];

                if (!prev && (job.status === 'running' || job.status === 'queued' || job.status === 'pending')) {
                    trackedJobs[job.id] = { status: job.status, leadsSeen: 0 };
                    if (job.status === 'running') {
                        send({ type: 'start', keyword: job.keyword, location: job.location, concurrency: job.concurrency || 3 });
                    }
                    continue;
                }

                if (!prev) {
                    trackedJobs[job.id] = { status: job.status, leadsSeen: job.leads_found || 0 };
                    continue;
                }

                if ((prev.status === 'queued' || prev.status === 'pending') && job.status === 'running') {
                    send({ type: 'start', keyword: job.keyword, location: job.location, concurrency: job.concurrency || 3 });
                    prev.status = 'running';
                }

                const currentLeads = job.leads_found || 0;
                if (job.status === 'running' && currentLeads > prev.leadsSeen) {
                    const newLeads = await db.getLeadsByJob(job.id);
                    const toSend = newLeads.slice(prev.leadsSeen);
                    for (const lead of toSend) {
                        send({
                            type: 'lead_found',
                            lead: { name: lead.name, phone: lead.phone, email: lead.email, rating: lead.rating, address: lead.address },
                            progress: { current: currentLeads, total: job.limit_count || 20 },
                        });
                    }
                    prev.leadsSeen = currentLeads;
                }

                if (job.status === 'running' && currentLeads > 0 && currentLeads !== prev.leadsSeen) {
                    send({ type: 'log', message: `Đang quét... ${currentLeads}/${job.limit_count || 20} leads` });
                }

                if (prev.status === 'running' && job.status === 'completed') {
                    const allLeads = await db.getLeadsByJob(job.id);
                    const withPhone = allLeads.filter((l: Lead) => l.phone && l.phone !== 'N/A').length;
                    const withEmail = allLeads.filter((l: Lead) => l.email && l.email !== '').length;
                    send({ type: 'complete', totalLeads: allLeads.length, withPhone, withEmail });
                    prev.status = 'completed';
                }

                if (prev.status === 'running' && job.status === 'failed') {
                    send({ type: 'error', message: job.error_message || 'Job thất bại' });
                    prev.status = 'failed';
                }

                prev.status = job.status;
            }

            res.write(': heartbeat\n\n');
        } catch (e) {
            // DB read error — ignore
        }
    }, 2000);

    req.on('close', () => { clearInterval(pollInterval); });
});

// POST /api/scrape — create a new scrape job
router.post('/scrape', validateBody(scrapeSchema), async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Vui lòng đăng nhập' });
    }
    const token = authHeader.split(' ')[1];
    const verified = await db.verifyToken(token);
    if (!verified) {
        return res.status(401).json({ error: 'Phiên đăng nhập hết hạn' });
    }
    const userId = verified.user.id;

    const profile = await db.getProfile(userId);
    const tier = profile?.tier || 'free';
    const limits = getTierLimits(tier);

    const todayJobs = await db.countUserJobsToday(userId);
    if (todayJobs >= limits.daily) {
        return res.status(429).json({
            error: `Đã đạt giới hạn ${limits.daily} jobs/ngày cho gói ${tier.toUpperCase()}. Nâng cấp để quét thêm.`,
            limit: limits.daily, used: todayJobs,
        });
    }

    const runningJobs = await db.countUserRunningJobs(userId);
    if (runningJobs >= limits.concurrent) {
        return res.status(429).json({
            error: `Đang có ${runningJobs} jobs chạy (giới hạn ${limits.concurrent} cho gói ${tier.toUpperCase()}). Đợi job hiện tại xong.`,
            limit: limits.concurrent, running: runningJobs,
        });
    }

    // M3: req.body đã được validate bởi Zod — keyword, location guaranteed non-empty
    const keyword = sanitizeInput(req.body.keyword, 200);
    const location = sanitizeInput(req.body.location, 200);
    const limitNum = Math.min(req.body.limit, 10000);
    const autoConcurrency = calculateAutoConcurrency(limitNum, runningJobs);
    const concurrencyNum = autoConcurrency.concurrency;

    const jobId = await db.createJob(keyword, location, limitNum, concurrencyNum, userId);
    logger.info(`[API] Job created: ${jobId} — "${keyword}" @ "${location}" (user: ${userId}, tier: ${tier}, concurrency: ${concurrencyNum})`);

    res.json({
        status: 'queued', jobId, keyword, location, tier,
        concurrency: concurrencyNum, concurrencyReason: autoConcurrency.reason,
        dailyUsed: todayJobs + 1, dailyLimit: limits.daily,
        message: `Job đã tạo — ${autoConcurrency.reason}`,
    });
});

export default router;
