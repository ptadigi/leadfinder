import { Request, Response, NextFunction } from 'express';
import { SupabaseDB } from '../../storage/supabase-db';
import logger from '../../utils/logger';
import { getPlans } from '../../settings';

/**
 * Rate Limiting Middleware — Per User Tier
 *
 * BUG #17 FIX: Đọc limits từ settings.json thay vì hardcode
 * Headers: X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset
 */

const db = new SupabaseDB();

// BUG #17 FIX: Dynamic tier limits từ settings.json
export function getTierLimits(tier: string): { daily: number; concurrent: number; monthly: number } {
    if (tier === 'admin') return { daily: 9999, concurrent: 100, monthly: 99999 };
    try {
        const plans = getPlans();
        const plan = plans[tier];
        if (plan) {
            return {
                daily: plan.daily_jobs || 3,
                concurrent: plan.concurrent_jobs || 1,
                monthly: (plan.daily_jobs || 3) * 30,
            };
        }
    } catch { /* fallback below */ }
    return { daily: 3, concurrent: 1, monthly: 50 };
}

export async function rateLimit(req: Request, res: Response, next: NextFunction): Promise<void> {
    // JWT-authenticated users without API key → check user profile tier
    if (req.userId && !req.apiKey) {
        const profile = await db.getProfile(req.userId);
        const tier = profile?.tier || 'free';
        const limits = getTierLimits(tier);
        const used = await db.countUserJobsToday(req.userId);
        const remaining = Math.max(0, limits.daily - used);
        const today = new Date().toISOString().split('T')[0];

        res.setHeader('X-RateLimit-Tier', tier);
        res.setHeader('X-RateLimit-Limit', limits.daily);
        res.setHeader('X-RateLimit-Remaining', remaining);
        res.setHeader('X-RateLimit-Reset', `${today}T00:00:00Z`);

        if (req.method === 'POST' && req.path === '/scrape' && used >= limits.daily) {
            res.status(429).json({
                success: false,
                error: {
                    code: 'RATE_LIMIT_EXCEEDED',
                    message: `Daily limit reached (${limits.daily}/day). Upgrade to ${tier === 'free' ? 'Pro' : 'Business'} for more.`,
                    tier,
                    limit: limits.daily,
                    used,
                    remaining: 0,
                    resetAt: `${today}T00:00:00Z (next day)`,
                },
            });
            return;
        }

        next();
        return;
    }

    // Internal (dashboard) requests → skip rate limit
    if (req.isInternal || !req.apiKey) {
        next();
        return;
    }

    const apiKey = req.apiKey as any;
    const tier = apiKey.tier || 'free';
    const limits = getTierLimits(tier);

    // Check daily reset
    const today = new Date().toISOString().split('T')[0];
    if (apiKey.last_reset !== today) {
        await db.resetDailyCounter(apiKey.key, today);
        apiKey.requests_today = 0;
    }

    const remaining = Math.max(0, limits.daily - apiKey.requests_today);

    // Set rate limit headers
    res.setHeader('X-RateLimit-Tier', tier);
    res.setHeader('X-RateLimit-Limit', limits.daily);
    res.setHeader('X-RateLimit-Remaining', remaining);
    res.setHeader('X-RateLimit-Reset', `${today}T00:00:00Z`);

    // Check limit
    if (apiKey.requests_today >= limits.daily) {
        res.status(429).json({
            success: false,
            error: {
                code: 'RATE_LIMIT_EXCEEDED',
                message: `Daily limit reached (${limits.daily}/day). Upgrade to ${tier === 'free' ? 'Pro' : 'Business'} for more.`,
                tier,
                limit: limits.daily,
                used: apiKey.requests_today,
                remaining: 0,
                resetAt: `${today}T00:00:00Z (next day)`,
                upgradeTip: tier === 'free'
                    ? 'Upgrade to Pro: 50 requests/day, 5 concurrent jobs'
                    : 'Upgrade to Business: 500 requests/day, 20 concurrent jobs',
            },
        });
        return;
    }

    // Increment counter
    await db.incrementRequestCounter(apiKey.key);
    next();
}

/**
 * Concurrent Job Limit Middleware — đặt trước POST /scrape
 * Kiểm tra số jobs đang chạy của user, từ chối nếu vượt tier limit.
 */
export async function checkConcurrentJobs(req: Request, res: Response, next: NextFunction): Promise<void> {
    const userId = req.userId;
    const apiKey = req.apiKey as any;
    let tier = apiKey?.tier || 'free';
    if (userId && !apiKey) {
        const profile = await db.getProfile(userId);
        tier = profile?.tier || 'free';
    }
    const limits = getTierLimits(tier);

    // Count running jobs for this user/key
    let runningCount = 0;
    if (userId) {
        const jobs = await db.getJobs(100, userId);
        runningCount = jobs.filter(j => j.status === 'running' || j.status === 'queued' || j.status === 'pending').length;
    } else if (apiKey?.user_id) {
        const jobs = await db.getJobs(100, apiKey.user_id);
        runningCount = jobs.filter(j => j.status === 'running' || j.status === 'queued' || j.status === 'pending').length;
    }

    res.setHeader('X-Concurrent-Limit', limits.concurrent);
    res.setHeader('X-Concurrent-Running', runningCount);

    if (runningCount >= limits.concurrent) {
        res.status(429).json({
            success: false,
            error: {
                code: 'CONCURRENT_LIMIT_EXCEEDED',
                message: `Max concurrent jobs reached (${limits.concurrent}). Wait for current jobs to finish or upgrade tier.`,
                tier,
                limit: limits.concurrent,
                running: runningCount,
                upgradeTip: tier === 'free'
                    ? 'Upgrade to Pro: up to 5 concurrent jobs'
                    : 'Upgrade to Business: up to 20 concurrent jobs',
            },
        });
        return;
    }

    next();
}
