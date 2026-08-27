import { Router } from 'express';
import { db, requireAdmin, safeError, logger } from '../shared';
import { getPlans, loadSettings, saveSettings, getSepayConfig as getSepayCfg, PlanConfig } from '../../settings';
import { Profile } from '../../models/types';
import { ScrapeJob } from '../../models/lead';

const router = Router();

// GET /api/admin/stats
router.get('/admin/stats', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
        const profiles = await db.getAllProfiles();
        const stats = await db.getStats();
        const jobs = await db.getJobs();
        const tierBreakdown: Record<string, number> = { free: 0, pro: 0, business: 0, admin: 0 };
        profiles.forEach((p: Profile) => { tierBreakdown[p.tier || 'free'] = (tierBreakdown[p.tier || 'free'] || 0) + 1; });
        const jobsByStatus: Record<string, number> = {};
        jobs.forEach((j: ScrapeJob) => { jobsByStatus[j.status] = (jobsByStatus[j.status] || 0) + 1; });
        res.json({ users: profiles.length, leads: stats.total || 0, jobs: jobs.length, tierBreakdown, jobsByStatus });
    } catch (e) { res.status(500).json({ error: safeError(e) }); }
});

// GET /api/admin/revenue — Dashboard doanh thu
router.get('/admin/revenue', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
        const [overview, revenueByPlan, revenueByMonth, recentOrders] = await Promise.all([
            db.getRevenueStats(),
            db.getRevenueByPlan(),
            db.getRevenueByMonth(12),
            db.getOrders(undefined, 1, 50),
        ]);
        res.json({ overview, revenueByPlan, revenueByMonth, recentOrders: recentOrders.data });
    } catch (e) { res.status(500).json({ error: safeError(e) }); }
});

// GET /api/admin/users
router.get('/admin/users', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
        const profiles = await db.getAllProfiles();
        res.json({ data: profiles });
    } catch (e) { res.status(500).json({ error: safeError(e) }); }
});

// PUT /api/admin/users/:id/tier
router.put('/admin/users/:id/tier', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
        const { tier } = req.body;
        if (!['free', 'pro', 'business', 'admin'].includes(tier)) {
            return res.status(400).json({ error: 'Invalid tier' });
        }
        await db.updateProfileTier(req.params.id, tier);
        res.json({ success: true, tier });
    } catch (e) { res.status(500).json({ error: safeError(e) }); }
});

// GET /api/admin/keys
router.get('/admin/keys', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
        const { data } = await db.getClient().from('api_keys').select('*').order('created_at', { ascending: false });
        res.json({ data: data || [] });
    } catch (e) { res.status(500).json({ error: safeError(e) }); }
});

// GET /api/admin/sepay-config
router.get('/admin/sepay-config', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    const s = getSepayCfg();
    const maskedKey = s.secret_key
        ? s.secret_key.substring(0, 4) + '****' + s.secret_key.substring(s.secret_key.length - 4)
        : '';
    res.json({
        sepay_merchant_id: s.merchant_id,
        sepay_secret_key: maskedKey,
        sepay_env: s.env,
        has_secret: !!s.secret_key,
        has_ipn_secret: !!s.ipn_secret,
    });
});

// PUT /api/admin/sepay-config
router.put('/admin/sepay-config', async (req, res) => {
    const adminUserId = await requireAdmin(req, res);
    if (!adminUserId) return;
    try {
        const settings = loadSettings();
        const keepExistingSecret = (value: unknown, fallback: string | undefined) => {
            if (typeof value !== 'string' || value.trim() === '' || value.includes('****')) {
                return fallback || '';
            }
            return value;
        };
        settings.sepay = {
            merchant_id: req.body.sepay_merchant_id || '',
            secret_key: keepExistingSecret(req.body.sepay_secret_key, settings.sepay?.secret_key),
            ipn_secret: req.body.sepay_ipn_secret ?? (settings.sepay?.ipn_secret || ''),
            env: req.body.sepay_env || 'sandbox',
        };
        saveSettings(settings);
        await db.addAuditLog({
            userId: adminUserId,
            action: 'admin.sepay_config.update',
            resourceType: 'payment_config',
            resourceId: 'sepay',
            ipAddress: req.ip,
            userAgent: req.headers['user-agent'],
            metadata: {
                merchantId: settings.sepay.merchant_id,
                env: settings.sepay.env,
                hasSecret: Boolean(settings.sepay.secret_key),
                hasIpnSecret: Boolean(settings.sepay.ipn_secret),
            },
        });
        logger.info(`[Admin] SePay config updated (env: ${settings.sepay.env})`);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: safeError(e) }); }
});

// GET /api/admin/plans
router.get('/admin/plans', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    res.json(getPlans());
});

// PUT /api/admin/plans
router.put('/admin/plans', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
        const plans = req.body;
        if (!plans || typeof plans !== 'object' || Array.isArray(plans)) {
            return res.status(400).json({ error: 'Plans phải là object' });
        }
        const validKeys = ['free', 'pro', 'business'];
        for (const [key, plan] of Object.entries(plans)) {
            if (!validKeys.includes(key)) {
                return res.status(400).json({ error: `Plan key không hợp lệ: ${key}` });
            }
            const p = plan as PlanConfig;
            if (typeof p.name !== 'string' || typeof p.price !== 'number' ||
                typeof p.daily_jobs !== 'number' || typeof p.concurrent_jobs !== 'number' ||
                typeof p.max_leads !== 'number' || !Array.isArray(p.features)) {
                return res.status(400).json({ error: `Plan "${key}" thiếu trường hoặc sai kiểu dữ liệu` });
            }
        }
        const settings = loadSettings();
        settings.plans = plans as Record<string, PlanConfig>;
        saveSettings(settings);
        logger.info(`[Admin] Plan config updated`);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: safeError(e) }); }
});

// --- Public routes (no auth) ---
router.get('/plans', (_req, res) => {
    res.json(getPlans());
});

router.get('/public-stats', async (_req, res) => {
    try {
        const { count: leadCount } = await db.getClient()
            .from('leads').select('*', { count: 'exact', head: true });
        const { count: jobCount } = await db.getClient()
            .from('scrape_jobs').select('*', { count: 'exact', head: true }).eq('status', 'completed');
        res.json({ total_leads: leadCount || 0, completed_jobs: jobCount || 0 });
    } catch {
        res.json({ total_leads: 0, completed_jobs: 0 });
    }
});

export default router;
