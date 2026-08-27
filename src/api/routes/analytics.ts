import { Router } from 'express';
import { db, requireAdmin, requireAuth, safeError } from '../shared';

const router = Router();

type RangeKey = '7d' | '30d' | '90d';
type TrendBucket = {
    date: string;
    leads: number;
    contactableLeads: number;
    jobs: number;
    completedJobs: number;
    failedJobs: number;
};

type LeadAnalyticsRow = {
    user_id?: string | null;
    created_at: string | null;
    phone: string | null;
    email: string | null;
    rating: number | null;
    quality_label: string | null;
    phone_type: string | null;
    phone_status: string | null;
    email_status: string | null;
    search_keyword: string | null;
    search_location: string | null;
};

type JobAnalyticsRow = {
    id: string;
    user_id?: string | null;
    keyword: string | null;
    location: string | null;
    status: string;
    leads_found: number | null;
    total_found: number | null;
    with_phone: number | null;
    with_email: number | null;
    created_at: string | null;
    started_at: string | null;
    completed_at: string | null;
};

function startOfUtcDay(date: Date): Date {
    const d = new Date(date);
    d.setUTCHours(0, 0, 0, 0);
    return d;
}

function addUtcDays(date: Date, days: number): Date {
    const d = new Date(date);
    d.setUTCDate(d.getUTCDate() + days);
    return d;
}

function parseRange(value: unknown): { key: RangeKey; days: number; since: string; previousSince: string; previousUntil: string } {
    const key = value === '7d' || value === '90d' ? value : '30d';
    const days = key === '7d' ? 7 : key === '90d' ? 90 : 30;
    const today = startOfUtcDay(new Date());
    const sinceDate = addUtcDays(today, -(days - 1));
    const previousUntil = sinceDate;
    const previousSince = addUtcDays(sinceDate, -days);
    return {
        key,
        days,
        since: sinceDate.toISOString(),
        previousSince: previousSince.toISOString(),
        previousUntil: previousUntil.toISOString(),
    };
}

function dateKey(value: string | null | undefined): string {
    if (!value) return '';
    return new Date(value).toISOString().slice(0, 10);
}

function emptyTrend(days: number): TrendBucket[] {
    const buckets: TrendBucket[] = [];
    const start = new Date();
    start.setUTCDate(start.getUTCDate() - (days - 1));
    start.setUTCHours(0, 0, 0, 0);
    for (let i = 0; i < days; i++) {
        const d = new Date(start);
        d.setUTCDate(start.getUTCDate() + i);
        buckets.push({
            date: d.toISOString().slice(0, 10),
            leads: 0,
            contactableLeads: 0,
            jobs: 0,
            completedJobs: 0,
            failedJobs: 0,
        });
    }
    return buckets;
}

function increment(map: Record<string, number>, key: string | null | undefined): void {
    const normalized = key || 'unknown';
    map[normalized] = (map[normalized] || 0) + 1;
}

function isContactable(lead: LeadAnalyticsRow): boolean {
    return !!((lead.phone && lead.phone.trim()) || (lead.email && lead.email.trim()));
}

function durationMinutes(job: JobAnalyticsRow): number | null {
    if (!job.started_at || !job.completed_at) return null;
    const minutes = (new Date(job.completed_at).getTime() - new Date(job.started_at).getTime()) / 60000;
    return Number.isFinite(minutes) && minutes >= 0 ? minutes : null;
}

function percent(part: number, total: number): number {
    return total > 0 ? Math.round((part / total) * 1000) / 10 : 0;
}

async function getLeads(userId: string | undefined, since: string, limit: number, until?: string): Promise<LeadAnalyticsRow[]> {
    let query = db.getClient()
        .from('leads')
        .select('user_id, created_at, phone, email, rating, quality_label, phone_type, phone_status, email_status, search_keyword, search_location')
        .gte('created_at', since)
        .order('created_at', { ascending: true })
        .limit(limit);
    if (until) query = query.lt('created_at', until);
    if (userId) query = query.eq('user_id', userId);
    const { data, error } = await query;
    if (error) throw new Error(`getLeadsAnalytics: ${error.message}`);
    return (data || []) as LeadAnalyticsRow[];
}

async function getJobs(userId: string | undefined, since: string, limit: number, until?: string): Promise<JobAnalyticsRow[]> {
    let query = db.getClient()
        .from('scrape_jobs')
        .select('id, user_id, keyword, location, status, leads_found, total_found, with_phone, with_email, created_at, started_at, completed_at')
        .gte('created_at', since)
        .order('created_at', { ascending: true })
        .limit(limit);
    if (until) query = query.lt('created_at', until);
    if (userId) query = query.eq('user_id', userId);
    const { data, error } = await query;
    if (error) throw new Error(`getJobsAnalytics: ${error.message}`);
    return (data || []) as JobAnalyticsRow[];
}

function delta(current: number, previous: number): { current: number; previous: number; change: number; changePercent: number } {
    const change = Math.round((current - previous) * 10) / 10;
    const changePercent = previous > 0 ? Math.round(((current - previous) / previous) * 1000) / 10 : (current > 0 ? 100 : 0);
    return { current, previous, change, changePercent };
}

function buildComparison(current: ReturnType<typeof buildAnalytics>, previous: ReturnType<typeof buildAnalytics>) {
    return {
        totalLeads: delta(current.overview.totalLeads, previous.overview.totalLeads),
        contactableLeads: delta(current.overview.contactableLeads, previous.overview.contactableLeads),
        totalJobs: delta(current.overview.totalJobs, previous.overview.totalJobs),
        contactRate: delta(current.overview.contactRate, previous.overview.contactRate),
        completionRate: delta(current.overview.completionRate, previous.overview.completionRate),
        failureRate: delta(current.overview.failureRate, previous.overview.failureRate),
    };
}

function buildHealthScore(analytics: ReturnType<typeof buildAnalytics>): { score: number; label: string; reasons: string[] } {
    const reasons: string[] = [];
    let score = 50;
    score += Math.min(20, analytics.overview.contactRate * 0.3);
    score += Math.min(15, analytics.overview.completionRate * 0.15);
    score -= Math.min(25, analytics.overview.failureRate * 0.6);
    score += Math.min(10, (analytics.qualityBreakdown['Hot Lead'] || 0) * 2);
    if (analytics.overview.totalJobs === 0) reasons.push('Chưa có job trong kỳ.');
    if (analytics.overview.contactRate >= 50) reasons.push('Lead có thông tin liên hệ tốt.');
    if (analytics.overview.completionRate >= 80) reasons.push('Job hoàn tất ổn định.');
    if (analytics.overview.failureRate >= 20) reasons.push('Tỉ lệ job lỗi đang kéo điểm xuống.');
    if ((analytics.qualityBreakdown['Hot Lead'] || 0) > 0) reasons.push('Có Hot Lead để ưu tiên xử lý.');
    const normalized = Math.max(0, Math.min(100, Math.round(score)));
    const label = normalized >= 80 ? 'Tốt' : normalized >= 60 ? 'Ổn' : normalized >= 40 ? 'Cần chú ý' : 'Rủi ro';
    return { score: normalized, label, reasons };
}

function buildInsights(analytics: ReturnType<typeof buildAnalytics>): string[] {
    const insights: string[] = [];
    const topKeyword = analytics.keywordPerformance[0];
    const topLocation = analytics.locationPerformance[0];
    const hotCount = analytics.qualityBreakdown['Hot Lead'] || 0;

    if (topKeyword) {
        insights.push(`Từ khóa "${topKeyword.keyword}" đang tạo nhiều lead nhất (${topKeyword.total} lead, ${topKeyword.contactRate}% liên hệ được).`);
    }
    if (topLocation) {
        insights.push(`Khu vực "${topLocation.location}" nổi bật nhất (${topLocation.total} lead, ${topLocation.phoneRate}% có SĐT).`);
    }
    if (analytics.overview.failureRate >= 20) {
        insights.push(`Tỉ lệ job lỗi ${analytics.overview.failureRate}% đang cao, nên kiểm tra proxy/worker/keyword khó quét.`);
    }
    if (analytics.overview.queueBacklog >= 10) {
        insights.push(`Hàng đợi đang có ${analytics.overview.queueBacklog} job, nên tăng worker hoặc giảm concurrency job nặng.`);
    }
    if (analytics.overview.staleJobs > 0) {
        insights.push(`Có ${analytics.overview.staleJobs} job chạy quá 30 phút, nên kiểm tra worker bị treo hoặc proxy timeout.`);
    }
    if (analytics.overview.contactRate < 30 && analytics.overview.totalLeads > 20) {
        insights.push(`Tỉ lệ lead liên hệ được chỉ ${analytics.overview.contactRate}%, nên ưu tiên keyword/location có phone rate cao hơn.`);
    }
    if (hotCount > 0) {
        insights.push(`Có ${hotCount} Hot Lead trong kỳ, nên xử lý hoặc export trước.`);
    }
    if (!insights.length) {
        insights.push('Chưa đủ dữ liệu để tạo khuyến nghị. Hãy chạy thêm job theo nhiều keyword/location.');
    }
    return insights.slice(0, 5);
}

function buildAnalytics(leads: LeadAnalyticsRow[], jobs: JobAnalyticsRow[], days: number) {
    const trend = emptyTrend(days);
    const trendMap = new Map(trend.map((bucket) => [bucket.date, bucket]));
    const qualityBreakdown: Record<string, number> = {};
    const phoneTypeBreakdown: Record<string, number> = {};
    const phoneStatusBreakdown: Record<string, number> = {};
    const emailStatusBreakdown: Record<string, number> = {};
    const keywordMap = new Map<string, { keyword: string; total: number; contactable: number; withPhone: number; withEmail: number; ratingSum: number; ratingCount: number; hot: number }>();
    const locationMap = new Map<string, { location: string; total: number; contactable: number; withPhone: number; withEmail: number; ratingSum: number; ratingCount: number; hot: number }>();

    let withPhone = 0;
    let withEmail = 0;
    let contactable = 0;
    let ratingSum = 0;
    let ratingCount = 0;

    for (const lead of leads) {
        const day = trendMap.get(dateKey(lead.created_at));
        if (day) {
            day.leads++;
            if (isContactable(lead)) day.contactableLeads++;
        }
        if (lead.phone && lead.phone.trim()) withPhone++;
        if (lead.email && lead.email.trim()) withEmail++;
        if (isContactable(lead)) contactable++;
        if (typeof lead.rating === 'number' && lead.rating > 0) {
            ratingSum += lead.rating;
            ratingCount++;
        }
        increment(qualityBreakdown, lead.quality_label);
        increment(phoneTypeBreakdown, lead.phone_type);
        increment(phoneStatusBreakdown, lead.phone_status);
        increment(emailStatusBreakdown, lead.email_status);

        const keyword = lead.search_keyword || 'unknown';
        const keywordStats = keywordMap.get(keyword) || { keyword, total: 0, contactable: 0, withPhone: 0, withEmail: 0, ratingSum: 0, ratingCount: 0, hot: 0 };
        keywordStats.total++;
        if (isContactable(lead)) keywordStats.contactable++;
        if (lead.phone && lead.phone.trim()) keywordStats.withPhone++;
        if (lead.email && lead.email.trim()) keywordStats.withEmail++;
        if (lead.quality_label === 'Hot Lead') keywordStats.hot++;
        if (typeof lead.rating === 'number' && lead.rating > 0) { keywordStats.ratingSum += lead.rating; keywordStats.ratingCount++; }
        keywordMap.set(keyword, keywordStats);

        const location = lead.search_location || 'unknown';
        const locationStats = locationMap.get(location) || { location, total: 0, contactable: 0, withPhone: 0, withEmail: 0, ratingSum: 0, ratingCount: 0, hot: 0 };
        locationStats.total++;
        if (isContactable(lead)) locationStats.contactable++;
        if (lead.phone && lead.phone.trim()) locationStats.withPhone++;
        if (lead.email && lead.email.trim()) locationStats.withEmail++;
        if (lead.quality_label === 'Hot Lead') locationStats.hot++;
        if (typeof lead.rating === 'number' && lead.rating > 0) { locationStats.ratingSum += lead.rating; locationStats.ratingCount++; }
        locationMap.set(location, locationStats);
    }

    const jobsByStatus: Record<string, number> = {};
    let completedJobs = 0;
    let failedJobs = 0;
    let runningJobs = 0;
    let durationSum = 0;
    let durationCount = 0;
    for (const job of jobs) {
        const day = trendMap.get(dateKey(job.created_at));
        if (day) {
            day.jobs++;
            if (job.status === 'completed') day.completedJobs++;
            if (job.status === 'failed' || job.status === 'interrupted') day.failedJobs++;
        }
        increment(jobsByStatus, job.status);
        if (job.status === 'completed') completedJobs++;
        if (job.status === 'failed' || job.status === 'interrupted') failedJobs++;
        if (job.status === 'queued' || job.status === 'pending' || job.status === 'running') runningJobs++;
        const minutes = durationMinutes(job);
        if (minutes !== null) { durationSum += minutes; durationCount++; }
    }

    const keywordPerformance = Array.from(keywordMap.values())
        .map((item) => ({
            keyword: item.keyword,
            total: item.total,
            contactable: item.contactable,
            withPhone: item.withPhone,
            withEmail: item.withEmail,
            hot: item.hot,
            contactRate: percent(item.contactable, item.total),
            phoneRate: percent(item.withPhone, item.total),
            emailRate: percent(item.withEmail, item.total),
            avgRating: item.ratingCount ? Math.round((item.ratingSum / item.ratingCount) * 10) / 10 : 0,
        }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 20);

    const locationPerformance = Array.from(locationMap.values())
        .map((item) => ({
            location: item.location,
            total: item.total,
            contactable: item.contactable,
            withPhone: item.withPhone,
            withEmail: item.withEmail,
            hot: item.hot,
            contactRate: percent(item.contactable, item.total),
            phoneRate: percent(item.withPhone, item.total),
            emailRate: percent(item.withEmail, item.total),
            avgRating: item.ratingCount ? Math.round((item.ratingSum / item.ratingCount) * 10) / 10 : 0,
        }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 20);

    const queueBacklog = (jobsByStatus.queued || 0) + (jobsByStatus.pending || 0);
    const staleJobs = jobs.filter((job) => {
        if (job.status !== 'running' || !job.started_at) return false;
        return Date.now() - new Date(job.started_at).getTime() > 30 * 60 * 1000;
    }).length;
    const totalLeadsPerCompletedJob = completedJobs > 0 ? Math.round((leads.length / completedJobs) * 10) / 10 : 0;

    return {
        overview: {
            totalLeads: leads.length,
            contactableLeads: contactable,
            withPhone,
            withEmail,
            avgRating: ratingCount ? Math.round((ratingSum / ratingCount) * 10) / 10 : 0,
            totalJobs: jobs.length,
            completedJobs,
            failedJobs,
            runningJobs,
            completionRate: percent(completedJobs, jobs.length),
            failureRate: percent(failedJobs, jobs.length),
            contactRate: percent(contactable, leads.length),
            avgJobDurationMinutes: durationCount ? Math.round((durationSum / durationCount) * 10) / 10 : 0,
            queueBacklog,
            staleJobs,
            leadsPerCompletedJob: totalLeadsPerCompletedJob,
        },
        trend,
        qualityBreakdown,
        phoneTypeBreakdown,
        phoneStatusBreakdown,
        emailStatusBreakdown,
        jobsByStatus,
        keywordPerformance,
        locationPerformance,
    };
}

function topUsers(profiles: any[], leads: any[], jobs: any[]) {
    const profileMap = new Map(profiles.map((p) => [p.id, p]));
    const map = new Map<string, { userId: string; email: string; tier: string; leads: number; jobs: number; completedJobs: number; failedJobs: number }>();
    const ensure = (userId: string | null | undefined) => {
        const id = userId || 'unknown';
        const profile = profileMap.get(id);
        const row = map.get(id) || { userId: id, email: profile?.email || '', tier: profile?.tier || 'unknown', leads: 0, jobs: 0, completedJobs: 0, failedJobs: 0 };
        map.set(id, row);
        return row;
    };
    for (const lead of leads) ensure(lead.user_id).leads++;
    for (const job of jobs) {
        const row = ensure(job.user_id);
        row.jobs++;
        if (job.status === 'completed') row.completedJobs++;
        if (job.status === 'failed' || job.status === 'interrupted') row.failedJobs++;
    }
    return Array.from(map.values()).sort((a, b) => (b.leads + b.jobs) - (a.leads + a.jobs)).slice(0, 20);
}

router.get('/analytics/overview', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const range = parseRange(req.query.range);
        const [leads, jobs, previousLeads, previousJobs] = await Promise.all([
            getLeads(userId, range.since, 20000),
            getJobs(userId, range.since, 5000),
            getLeads(userId, range.previousSince, 20000, range.previousUntil),
            getJobs(userId, range.previousSince, 5000, range.previousUntil),
        ]);
        const analytics = buildAnalytics(leads, jobs, range.days);
        const previous = buildAnalytics(previousLeads, previousJobs, range.days);
        res.json({
            range: range.key,
            ...analytics,
            comparison: buildComparison(analytics, previous),
            health: buildHealthScore(analytics),
            insights: buildInsights(analytics),
        });
    } catch (e) {
        res.status(500).json({ error: safeError(e) });
    }
});

router.get('/admin/analytics', async (req, res) => {
    try {
        if (!await requireAdmin(req, res)) return;
        const range = parseRange(req.query.range);
        const [leads, jobs, previousLeads, previousJobs, profiles, keys] = await Promise.all([
            getLeads(undefined, range.since, 50000),
            getJobs(undefined, range.since, 20000),
            getLeads(undefined, range.previousSince, 50000, range.previousUntil),
            getJobs(undefined, range.previousSince, 20000, range.previousUntil),
            db.getAllProfiles(),
            db.getClient().from('api_keys').select('id, user_id, tier, is_active, requests_today, created_at').limit(10000),
        ]);
        const tierBreakdown: Record<string, number> = { free: 0, pro: 0, business: 0, admin: 0 };
        for (const p of profiles) tierBreakdown[p.tier || 'free'] = (tierBreakdown[p.tier || 'free'] || 0) + 1;
        const activeUserIds = new Set<string>();
        leads.forEach((lead: any) => { if (lead.user_id) activeUserIds.add(lead.user_id); });
        jobs.forEach((job: any) => { if (job.user_id) activeUserIds.add(job.user_id); });
        const analytics = buildAnalytics(leads, jobs, range.days);
        const previous = buildAnalytics(previousLeads, previousJobs, range.days);
        res.json({
            range: range.key,
            ...analytics,
            comparison: buildComparison(analytics, previous),
            health: buildHealthScore(analytics),
            insights: buildInsights(analytics),
            userOverview: {
                totalUsers: profiles.length,
                activeUsers: activeUserIds.size,
                activationRate: percent(activeUserIds.size, profiles.length),
                tierBreakdown,
                apiKeys: keys.data?.length || 0,
                activeApiKeys: (keys.data || []).filter((k: any) => k.is_active).length,
                apiRequestsToday: (keys.data || []).reduce((sum: number, k: any) => sum + (k.requests_today || 0), 0),
            },
            topUsers: topUsers(profiles, leads as any[], jobs as any[]),
        });
    } catch (e) {
        res.status(500).json({ error: safeError(e) });
    }
});

export default router;
