import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Lead, ScrapeJob } from '../models/lead';
import { Profile, ApiKey, AuthUser, Order, RevenueOverview, MonthlyRevenue, JobStatusUpdate } from '../models/types';
import { config } from '../config';
import logger from '../utils/logger';
import { randomUUID } from 'crypto';
import { decryptToken, encryptToken } from '../utils/token-crypto';
import { getPlans } from '../settings';
import { formatEmailsForStorage } from '../utils/email-normalizer';
import { analyzeLeadQuality } from '../utils/lead-quality';

/**
 * Supabase Database — Primary storage thay thế SQLite.
 * Dùng service_role key (bypass RLS) cho server + worker operations.
 * Anon key + user JWT cho frontend operations (RLS enforced).
 */
export class SupabaseDB {
    private client: SupabaseClient;

    constructor() {
        if (!config.supabase.url || !config.supabase.serviceKey) {
            throw new Error('SUPABASE_URL and SUPABASE_SERVICE_KEY required');
        }
        this.client = createClient(config.supabase.url, config.supabase.serviceKey, {
            auth: { persistSession: false, autoRefreshToken: false },
        });
        logger.info('[SupabaseDB] Connected');
    }

    /** Get raw Supabase client for advanced operations */
    getClient(): SupabaseClient {
        return this.client;
    }

    // ==================== JOBS ====================

    async createJob(keyword: string, location: string, limitCount: number, concurrency: number, userId?: string): Promise<string> {
        const id = randomUUID();
        const { error } = await this.client.from('scrape_jobs').insert({
            id,
            keyword,
            location,
            limit_count: limitCount,
            concurrency,
            status: 'queued',
            priority: 5,
            user_id: userId || null,
            required_worker_version: 'coverage-v1',
        });
        if (error) throw new Error(`createJob: ${error.message}`);
        logger.info(`[SupabaseDB] Job created: ${id} — "${keyword}" tại "${location}"`);
        return id;
    }

    async countUserJobsToday(userId: string): Promise<number> {
        // BUG #14 FIX: Dùng UTC timezone nhất quán thay vì local timezone server
        const today = new Date();
        const utcToday = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
        const { count, error } = await this.client
            .from('scrape_jobs')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', userId)
            .gte('created_at', utcToday.toISOString());
        if (error) { logger.error(`countUserJobsToday: ${error.message}`); return 0; }
        return count || 0;
    }

    async countUserRunningJobs(userId: string): Promise<number> {
        const { count, error } = await this.client
            .from('scrape_jobs')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', userId)
            .in('status', ['queued', 'pending', 'running']);
        if (error) { logger.error(`countUserRunningJobs: ${error.message}`); return 0; }
        return count || 0;
    }

    async updateJobStatus(jobId: string | null | undefined, status: string, extra?: Partial<ScrapeJob>): Promise<void> {
        if (!jobId) {
            logger.error(`[SupabaseDB] updateJobStatus skipped: missing jobId for status=${status}`);
            return;
        }
        const update: JobStatusUpdate = { status };
        if (status === 'running' && !extra?.started_at) update.started_at = new Date().toISOString();
        if (['completed', 'failed', 'cancelled', 'interrupted'].includes(status)) update.completed_at = new Date().toISOString();
        if (extra) {
            if (extra.total_found !== undefined) update.total_found = extra.total_found;
            if (extra.with_phone !== undefined) update.with_phone = extra.with_phone;
            if (extra.with_email !== undefined) update.with_email = extra.with_email;
            if (extra.error_message !== undefined) update.error_message = extra.error_message ?? null;
            if (extra.worker_id !== undefined) update.worker_id = extra.worker_id;
            if (extra.claimed_at !== undefined) update.claimed_at = extra.claimed_at;
            if (extra.last_heartbeat !== undefined) update.last_heartbeat = extra.last_heartbeat;
            if (extra.progress !== undefined) update.progress = extra.progress;
            if (extra.leads_found !== undefined) update.leads_found = extra.leads_found;
        }
        const { error } = await this.client.from('scrape_jobs').update(update).eq('id', jobId);
        if (error) logger.error(`[SupabaseDB] updateJobStatus: ${error.message}`);
    }

    async getJob(jobId: string): Promise<ScrapeJob | null> {
        const { data, error } = await this.client.from('scrape_jobs').select('*').eq('id', jobId).maybeSingle();
        if (error) { logger.error(`getJob: ${error.message}`); return null; }
        return data as ScrapeJob | null;
    }

    async getJobs(limit = 50, userId?: string): Promise<ScrapeJob[]> {
        let query = this.client.from('scrape_jobs').select('*').order('created_at', { ascending: false }).limit(limit);
        if (userId) query = query.eq('user_id', userId);
        const { data, error } = await query;
        if (error) { logger.error(`getJobs: ${error.message}`); return []; }
        return (data || []) as ScrapeJob[];
    }

    private sanitizeAuditMetadata(metadata: Record<string, unknown> = {}): Record<string, unknown> {
        const secretKeys = new Set(['apiKey', 'clientSecret', 'webhookUrl', 'accessToken', 'refreshToken', 'password', 'token', 'secret', 'secretKey', 'ipnSecret']);
        return Object.fromEntries(Object.entries(metadata).map(([key, value]) => [
            key,
            secretKeys.has(key) ? '********' : value,
        ]));
    }

    async getAuditLogs(userId: string, options: { action?: string; resourceType?: string; limit?: number } = {}): Promise<any[]> {
        let query = this.client.from('audit_logs').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(Math.min(options.limit || 100, 200));
        if (options.action) query = query.eq('action', options.action);
        if (options.resourceType) query = query.eq('resource_type', options.resourceType);
        const { data, error } = await query;
        if (error) { logger.error(`getAuditLogs: ${error.message}`); return []; }
        return data || [];
    }

    async addAuditLog(input: { userId?: string | null; action: string; resourceType: string; resourceId?: string | null; ipAddress?: string | null; userAgent?: string | null; metadata?: Record<string, unknown> }): Promise<void> {
        const { error } = await this.client.from('audit_logs').insert({
            user_id: input.userId || null,
            action: input.action,
            resource_type: input.resourceType,
            resource_id: input.resourceId || null,
            ip_address: input.ipAddress || null,
            user_agent: input.userAgent || null,
            metadata: this.sanitizeAuditMetadata(input.metadata || {}),
        });
        if (error) logger.error(`addAuditLog: ${error.message}`);
    }

    async upsertWorkerHeartbeat(input: {
        workerId: string; version: string; status?: 'online' | 'shutting_down' | 'offline'; activeJobs: number; maxConcurrent: number; browserSlots: number; hasAvailableSlot: boolean; metadata?: Record<string, unknown>;
    }): Promise<void> {
        const { error } = await this.client.from('worker_heartbeats').upsert({
            worker_id: input.workerId,
            version: input.version,
            status: input.status || 'online',
            active_jobs: input.activeJobs,
            max_concurrent: input.maxConcurrent,
            browser_slots: input.browserSlots,
            has_available_slot: input.hasAvailableSlot,
            last_seen_at: new Date().toISOString(),
            metadata: input.metadata || {},
            updated_at: new Date().toISOString(),
        }, { onConflict: 'worker_id' });
        if (error) logger.error(`upsertWorkerHeartbeat: ${error.message}`);
    }

    async getQueueStatus(userId: string): Promise<Record<string, unknown>> {
        const now = Date.now();
        const staleCutoff = now - 60000;
        const [{ data: jobs, error: jobsError }, { data: tasks, error: tasksError }, { data: workers, error: workersError }] = await Promise.all([
            this.client.from('scrape_jobs')
                .select('id,status,worker_id,required_worker_version,last_heartbeat,created_at,claimed_at,keyword,location,leads_found,limit_count')
                .eq('user_id', userId)
                .in('status', ['queued', 'pending', 'running', 'paused'])
                .order('created_at', { ascending: false })
                .limit(100),
            this.client.from('search_tasks')
                .select('status,lease_expires_at')
                .eq('user_id', userId)
                .in('status', ['pending', 'running', 'failed', 'skipped']),
            this.client.from('worker_heartbeats')
                .select('*')
                .gte('last_seen_at', new Date(now - 45000).toISOString())
                .order('last_seen_at', { ascending: false }),
        ]);
        if (jobsError) logger.error(`getQueueStatus jobs: ${jobsError.message}`);
        if (tasksError) logger.error(`getQueueStatus tasks: ${tasksError.message}`);
        if (workersError) logger.error(`getQueueStatus workers: ${workersError.message}`);

        const rows = jobs || [];
        const workerRows = workers || [];
        const activeWorkers = workerRows.length > 0
            ? workerRows.map((worker: any) => worker.worker_id)
            : Array.from(new Set(rows.filter((job: any) => job.status === 'running' && job.worker_id).map((job: any) => job.worker_id)));
        const staleJobs = rows.filter((job: any) => job.status === 'running' && (!job.last_heartbeat || Number(job.last_heartbeat) < staleCutoff));
        const taskRows = tasks || [];
        const expiredLeases = taskRows.filter((task: any) => task.status === 'running' && task.lease_expires_at && new Date(task.lease_expires_at).getTime() < now).length;

        return {
            queue: {
                queued: rows.filter((job: any) => job.status === 'queued' || job.status === 'pending').length,
                running: rows.filter((job: any) => job.status === 'running').length,
                paused: rows.filter((job: any) => job.status === 'paused').length,
                stale: staleJobs.length,
            },
            workers: {
                online: activeWorkers.length,
                ids: activeWorkers,
                expectedVersion: 'coverage-v1',
                rows: workerRows,
            },
            tasks: {
                pending: taskRows.filter((task: any) => task.status === 'pending').length,
                running: taskRows.filter((task: any) => task.status === 'running').length,
                failed: taskRows.filter((task: any) => task.status === 'failed').length,
                skipped: taskRows.filter((task: any) => task.status === 'skipped').length,
                expiredLeases,
            },
            recentActiveJobs: rows.slice(0, 10),
        };
    }

    async getLeadsByJob(jobId: string, limit: number = 5000): Promise<Lead[]> {
        // BUG #16 FIX: Thêm limit để tránh Supabase tự cắt ở 1000 rows
        const { data, error } = await this.client.from('leads').select('*').eq('job_id', jobId).limit(limit);
        if (error) { logger.error(`getLeadsByJob: ${error.message}`); return []; }
        return (data || []) as Lead[];
    }

    // ==================== WORKER ====================

    async claimNextJob(workerId: string): Promise<ScrapeJob | null> {
        // BUG #5 FIX: Thử dùng RPC trước (atomic claim), fallback SELECT+UPDATE
        try {
            const { data: rpcResult, error: rpcErr } = await this.client.rpc('claim_next_job', {
                p_worker_id: workerId,
            }).maybeSingle();
            if (!rpcErr && rpcResult) {
                const rpc = rpcResult as any;
                if (!rpc.id || !rpc.keyword || !rpc.location || !rpc.limit_count) {
                    logger.warn(`[SupabaseDB] Ignored invalid claimed job from RPC: ${JSON.stringify(rpc)}`);
                    return null;
                }
                logger.info(`[SupabaseDB] Claimed job (RPC): ${rpc.id} — "${rpc.keyword}" @ "${rpc.location}"`);
                return rpc as ScrapeJob;
            }
        } catch {
            // RPC chưa tồn tại — fallback
        }

        // Fallback: SELECT → conditional UPDATE (vẫn có small race window)
        const { data: job, error: fetchErr } = await this.client
            .from('scrape_jobs')
            .select('*')
            .eq('status', 'queued')
            .eq('required_worker_version', 'coverage-v1')
            .order('priority', { ascending: true })
            .order('created_at', { ascending: true })
            .limit(1)
            .maybeSingle();

        if (fetchErr || !job) return null;

        // Atomic claim: only new coverage-v1 jobs use queued status, so stale old workers cannot grab them.
        const { data: claimed, error: claimErr } = await this.client
            .from('scrape_jobs')
            .update({
                status: 'running',
                worker_id: workerId,
                claimed_at: new Date().toISOString(),
                started_at: new Date().toISOString(),
                last_heartbeat: Date.now(),
            })
            .eq('id', job.id)
            .eq('status', 'queued')
            .eq('required_worker_version', 'coverage-v1')
            .select()
            .maybeSingle();

        if (claimErr || !claimed) return null;
        logger.info(`[SupabaseDB] Claimed job: ${claimed.id} — "${claimed.keyword}" @ "${claimed.location}"`);
        return claimed as ScrapeJob;
    }

    async updateJobProgress(jobId: string | null | undefined, progress: number, leadsFound: number): Promise<void> {
        if (!jobId) {
            logger.error(`[SupabaseDB] updateJobProgress skipped: missing jobId`);
            return;
        }
        const { error } = await this.client.from('scrape_jobs').update({
            progress,
            leads_found: leadsFound,
            last_heartbeat: Date.now(),
        }).eq('id', jobId);
        if (error) logger.error(`updateJobProgress: ${error.message}`);
    }

    async updateHeartbeat(jobId: string | null | undefined): Promise<void> {
        if (!jobId) return;
        const { error } = await this.client.from('scrape_jobs').update({
            last_heartbeat: Date.now(),
        }).eq('id', jobId);
        if (error) logger.error(`updateHeartbeat: ${error.message}`);
    }

    async recoverStaleJobs(timeoutMs: number = 60000): Promise<number> {
        const cutoff = Date.now() - timeoutMs;
        const { data, error } = await this.client
            .from('scrape_jobs')
            .update({ status: 'queued', worker_id: null, claimed_at: null })
            .eq('status', 'running')
            .lt('last_heartbeat', cutoff)
            .select();
        if (error) { logger.error(`recoverStaleJobs: ${error.message}`); return 0; }
        const count = data?.length || 0;
        if (count > 0) logger.warn(`[SupabaseDB] Recovered ${count} stale jobs`);
        return count;
    }

    async getJobStatus(jobId: string): Promise<string | null> {
        const { data, error } = await this.client
            .from('scrape_jobs')
            .select('status')
            .eq('id', jobId)
            .maybeSingle();
        if (error || !data) return null;
        return data.status;
    }

    async countRunningJobs(workerId: string): Promise<number> {
        const { count, error } = await this.client
            .from('scrape_jobs')
            .select('*', { count: 'exact', head: true })
            .eq('worker_id', workerId)
            .eq('status', 'running');
        if (error) return 0;
        return count || 0;
    }

    // ==================== API KEYS ====================

    async createApiKey(name: string, tier: string = 'free', userId?: string): Promise<string> {
        const key = `sk_${randomUUID().replace(/-/g, '')}`;
        // Đọc limits từ settings.json thay vì hardcode (BUG #4 FIX)
        let limits = { max_concurrent: 1, daily_limit: 3 };
        try {
            const plans = getPlans();
            const plan = plans[tier];
            if (plan) {
                limits = { max_concurrent: plan.concurrent_jobs || 1, daily_limit: plan.daily_jobs || 3 };
            }
        } catch { /* fallback to defaults */ }

        const { error } = await this.client.from('api_keys').insert({
            key, name, tier, user_id: userId || null, ...limits,
        });
        if (error) throw new Error(`createApiKey: ${error.message}`);
        return key;
    }

    async deleteApiKey(id: number, userId: string): Promise<void> {
        const { error } = await this.client
            .from('api_keys')
            .delete()
            .eq('id', id)
            .eq('user_id', userId); // chỉ xóa key của chính mình
        if (error) throw new Error(`deleteApiKey: ${error.message}`);
    }

    async validateApiKey(key: string): Promise<ApiKey | null> {
        const { data, error } = await this.client
            .from('api_keys')
            .select('*')
            .eq('key', key)
            .eq('is_active', true)
            .maybeSingle();
        if (error || !data) return null;
        return data;
    }

    async resetDailyCounter(key: string, today: string): Promise<void> {
        const { error } = await this.client.from('api_keys').update({
            requests_today: 0,
            last_reset: today,
        }).eq('key', key);
        if (error) logger.error(`resetDailyCounter: ${error.message}`);
    }

    async incrementRequestCounter(key: string): Promise<void> {
        // BUG #5 FIX: Atomic increment — tránh race condition
        const { error } = await this.client.rpc('increment_api_counter', { p_key: key }).maybeSingle();
        if (error) {
            // Fallback nếu RPC chưa có: dùng cách cũ
            const { data } = await this.client.from('api_keys').select('requests_today').eq('key', key).maybeSingle();
            if (data) {
                await this.client.from('api_keys').update({
                    requests_today: (data.requests_today || 0) + 1,
                }).eq('key', key);
            }
        }
    }

    async getApiKeys(userId?: string): Promise<ApiKey[]> {
        let query = this.client.from('api_keys').select('*').order('created_at', { ascending: false });
        if (userId) query = query.eq('user_id', userId);
        const { data, error } = await query;
        if (error) return [];
        return data || [];
    }

    async deactivateApiKey(key: string): Promise<void> {
        await this.client.from('api_keys').update({ is_active: false }).eq('key', key);
    }

    // ==================== LEADS ====================

    async upsertLead(lead: Partial<Lead>): Promise<void> {
        await this.upsertMany([lead], lead.user_id || undefined);
    }

    async insertLeadAtomic(lead: Partial<Lead>, userId?: string): Promise<{ inserted: boolean; id?: number; hasPhone: boolean; hasEmail: boolean }> {
        const record: Record<string, unknown> = { ...this.toRecord(lead), user_id: userId || lead.user_id || null };
        try {
            const { data, error } = await this.client.rpc('insert_lead_and_increment_counters', { p_lead: record }).maybeSingle();
            if (!error && data) {
                const result = data as any;
                return { inserted: Boolean(result.inserted), id: result.id, hasPhone: Boolean(result.hasPhone), hasEmail: Boolean(result.hasEmail) };
            }
            if (error) logger.error(`insertLeadAtomic RPC: ${error.message}`);
        } catch {
            // Fallback below when migration has not been applied yet.
        }

        const { data: inserted, error: insertError } = await this.client.from('leads').insert(record).select('id').maybeSingle();
        if (!insertError && inserted) return { inserted: true, id: inserted.id, hasPhone: Boolean(record.phone), hasEmail: Boolean(record.email) };
        const duplicate = insertError?.code === '23505' || /duplicate key/i.test(insertError?.message || '');
        if (!duplicate && insertError) logger.error(`insertLeadAtomic fallback: ${insertError.message}`);
        return { inserted: false, hasPhone: Boolean(record.phone), hasEmail: Boolean(record.email) };
    }

    async upsertMany(leads: Partial<Lead>[], userId?: string): Promise<number> {
        if (leads.length === 0) return 0;
        let total = 0;
        for (const lead of leads) {
            const result = await this.insertLeadAtomic(lead, userId);
            if (result.inserted) total += 1;
        }
        return total;
    }

    async getAll(userId?: string, limit: number = 5000): Promise<Lead[]> {
        // BUG #7 FIX: Thêm explicit limit để tránh Supabase mặc định cắt ở 1000 rows
        let query = this.client.from('leads').select('*').order('created_at', { ascending: false }).limit(limit);
        if (userId) query = query.eq('user_id', userId);
        const { data, error } = await query;
        if (error) { logger.error(`getAll: ${error.message}`); return []; }
        return (data || []) as Lead[];
    }

    async getByKeyword(keyword: string, userId?: string): Promise<Lead[]> {
        let query = this.client.from('leads').select('*').eq('search_keyword', keyword);
        if (userId) query = query.eq('user_id', userId);
        const { data, error } = await query;
        if (error) return [];
        return (data || []) as Lead[];
    }

    /** FIX C3: DB-level pagination — uses .range() instead of loading all leads */
    private applyLeadFilters(query: any, options: {
        keyword?: string; jobId?: string; search?: string; hasPhone?: boolean; hasEmail?: boolean; qualityLabel?: string; phoneType?: string;
    }): any {
        if (options.jobId) query = query.eq('job_id', options.jobId);
        if (options.keyword) query = query.eq('search_keyword', options.keyword);
        if (options.search) {
            const term = `%${options.search.replace(/[%_]/g, '')}%`;
            query = query.or(`name.ilike.${term},address.ilike.${term},phone.ilike.${term},email.ilike.${term}`);
        }
        if (options.hasPhone) query = query.not('phone', 'is', null).neq('phone', '');
        if (options.hasEmail) query = query.not('email', 'is', null).neq('email', '');
        if (options.qualityLabel) query = query.eq('quality_label', options.qualityLabel);
        if (options.phoneType) query = query.eq('phone_type', options.phoneType);
        return query;
    }

    async getLeadsForExport(userId: string, options: {
        keyword?: string; jobId?: string; search?: string; hasPhone?: boolean; hasEmail?: boolean; qualityLabel?: string; phoneType?: string; limit?: number;
    }): Promise<Lead[]> {
        let query = this.client.from('leads').select('*').eq('user_id', userId).order('quality_score', { ascending: false, nullsFirst: false }).limit(options.limit || 10000);
        query = this.applyLeadFilters(query, options);
        const { data, error } = await query;
        if (error) { logger.error(`getLeadsForExport: ${error.message}`); return []; }
        return (data || []) as Lead[];
    }

    async getLeadsPaginated(userId: string, options: {
        keyword?: string; jobId?: string; search?: string; hasPhone?: boolean; hasEmail?: boolean; qualityLabel?: string; phoneType?: string;
        offset: number; limit: number; sortBy?: string; sortOrder?: 'asc' | 'desc';
    }): Promise<{ data: Lead[]; total: number }> {
        const allowedSortColumns = new Set([
            'name', 'phone', 'email', 'address', 'rating', 'search_keyword', 'website', 'created_at',
            'quality_score', 'quality_label', 'phone_type', 'phone_status', 'email_status',
        ]);
        const sortBy = options.sortBy && allowedSortColumns.has(options.sortBy) ? options.sortBy : 'created_at';
        const sortOrder = options.sortOrder === 'asc' ? 'asc' : 'desc';
        let query = this.client.from('leads').select('*', { count: 'exact' })
            .eq('user_id', userId);

        if (sortBy === 'phone') {
            query = query.order('phone', { ascending: sortOrder === 'asc', nullsFirst: sortOrder === 'asc' });
        } else if (sortBy === 'email') {
            query = query.order('email', { ascending: sortOrder === 'asc', nullsFirst: sortOrder === 'asc' });
        } else {
            query = query.order(sortBy, { ascending: sortOrder === 'asc', nullsFirst: false });
        }

        query = this.applyLeadFilters(query, options);

        query = query.range(options.offset, options.offset + options.limit - 1);

        const { data, error, count } = await query;
        if (error) { logger.error(`getLeadsPaginated: ${error.message}`); return { data: [], total: 0 }; }
        return { data: (data || []) as Lead[], total: count || 0 };
    }

    async count(userId?: string): Promise<number> {
        let query = this.client.from('leads').select('*', { count: 'exact', head: true });
        if (userId) query = query.eq('user_id', userId);
        const { count, error } = await query;
        if (error) return 0;
        return count || 0;
    }

    /** FIX C2: Lightweight stats — uses COUNT queries, not loading all rows */
    async getStats(): Promise<{ total: number; withPhone: number; withEmail: number; avgRating: string }> {
        const [totalRes, phoneRes, emailRes] = await Promise.all([
            this.client.from('leads').select('*', { count: 'exact', head: true }),
            this.client.from('leads').select('*', { count: 'exact', head: true }).not('phone', 'is', null).neq('phone', ''),
            this.client.from('leads').select('*', { count: 'exact', head: true }).not('email', 'is', null).neq('email', ''),
        ]);
        const total = totalRes.count || 0;
        const withPhone = phoneRes.count || 0;
        const withEmail = emailRes.count || 0;
        // Avg rating still needs data but only the rating column (lightweight)
        const { data: ratingData } = await this.client.from('leads').select('rating').not('rating', 'is', null).gt('rating', 0).limit(5000);
        const ratings = (ratingData || []).map((r: { rating: number }) => r.rating);
        const avgRating = ratings.length > 0 ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : '—';
        return { total, withPhone, withEmail, avgRating };
    }

    /** M1 FIX: Aggregated stats — Promise.all() parallel queries thay vì sequential */
    async getAggregatedStats(userId?: string): Promise<{
        total: number; withPhone: number; withEmail: number; avgRating: number;
        keywords: string[]; byKeyword: { keyword: string; total: number; withPhone: number; withEmail: number }[];
    }> {
        // Build base queries with optional userId filter
        const baseFilter = (q: any) => userId ? q.eq('user_id', userId) : q;

        // M1 FIX: Run 4 COUNT queries + 1 data query in parallel
        const [totalRes, phoneRes, emailRes, ratingRes, kwRes] = await Promise.all([
            baseFilter(this.client.from('leads').select('*', { count: 'exact', head: true })),
            baseFilter(this.client.from('leads').select('*', { count: 'exact', head: true }).not('phone', 'is', null).neq('phone', '')),
            baseFilter(this.client.from('leads').select('*', { count: 'exact', head: true }).not('email', 'is', null).neq('email', '')),
            baseFilter(this.client.from('leads').select('rating').not('rating', 'is', null).gt('rating', 0)),
            baseFilter(this.client.from('leads').select('search_keyword').not('search_keyword', 'is', null)),
        ]);

        const total = totalRes.count || 0;
        const withPhone = phoneRes.count || 0;
        const withEmail = emailRes.count || 0;

        const ratings: number[] = (ratingRes.data || []).map((r: { rating: number }) => r.rating);
        const avgRating = ratings.length > 0
            ? +(ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)
            : 0;

        const kwData = (kwRes.data || []) as { search_keyword: string }[];
        const keywords = Array.from(new Set(kwData.map(r => r.search_keyword).filter(Boolean))) as string[];

        // By keyword — BUG #6 FIX: Single query thay vì N+1 queries per keyword
        // Lấy tất cả leads chỉ với 3 cột nhẹ, rồi aggregate trong code
        const leadsQuery = baseFilter(this.client.from('leads').select('search_keyword, phone, email').limit(10000));
        const { data: leadsData } = await leadsQuery;

        interface LeadRow { search_keyword: string; phone: string | null; email: string | null; }
        const byKeywordMap = new Map<string, { total: number; withPhone: number; withEmail: number }>();
        for (const row of ((leadsData || []) as LeadRow[])) {
            const kw = row.search_keyword || '';
            if (!byKeywordMap.has(kw)) {
                byKeywordMap.set(kw, { total: 0, withPhone: 0, withEmail: 0 });
            }
            const entry = byKeywordMap.get(kw)!;
            entry.total++;
            if (row.phone && row.phone !== '') entry.withPhone++;
            if (row.email && row.email !== '') entry.withEmail++;
        }

        const byKeyword = Array.from(byKeywordMap.entries()).map(([keyword, stats]) => ({
            keyword,
            ...stats,
        }));

        return {
            total: total || 0,
            withPhone: withPhone || 0,
            withEmail: withEmail || 0,
            avgRating,
            keywords,
            byKeyword,
        };
    }

    async getLeadsByIds(ids: (string | number)[]): Promise<Lead[]> {
        const { data, error } = await this.client.from('leads').select('*').in('id', ids);
        if (error) return [];
        return (data || []) as Lead[];
    }

    async getLeadsByIdsForUser(ids: (string | number)[], userId: string): Promise<Lead[]> {
        const { data, error } = await this.client
            .from('leads')
            .select('*')
            .in('id', ids)
            .eq('user_id', userId);
        if (error) return [];
        return (data || []) as Lead[];
    }

    async deleteLeadsByJob(jobId: string, userId?: string): Promise<number> {
        let query = this.client.from('leads').delete().eq('job_id', jobId);
        if (userId) query = query.eq('user_id', userId);
        const { data, error } = await query.select();
        if (error) { logger.error(`deleteLeadsByJob: ${error.message}`); return 0; }
        return data?.length || 0;
    }

    async deleteLeads(ids: string[], userId: string): Promise<number> {
        const { data, error } = await this.client.from('leads').delete()
            .in('id', ids).eq('user_id', userId).select();
        if (error) { logger.error(`deleteLeads: ${error.message}`); return 0; }
        return data?.length || 0;
    }

    async autoMergeDuplicatesByJob(userId: string, jobId: string): Promise<{ groups: number; merged: number }> {
        const leads = await this.getLeadsByJob(jobId, 10000);
        const userLeads = leads.filter(lead => lead.user_id === userId);
        const { findDuplicateGroups } = await import('../services/duplicate-merge');
        const groups = findDuplicateGroups(userLeads).filter(group => group.reason === 'phone' && group.score >= 95);
        let merged = 0;
        for (const group of groups) {
            const duplicateIds = group.leadIds.filter(id => id !== group.primaryId);
            if (duplicateIds.length === 0) continue;
            const result = await this.mergeDuplicateLeads(userId, group.primaryId, duplicateIds);
            merged += result.merged;
        }
        if (merged > 0) {
            await this.addAuditLog({ userId, action: 'leads.auto_merge_duplicates', resourceType: 'scrape_job', resourceId: jobId, metadata: { groups: groups.length, merged } });
        }
        return { groups: groups.length, merged };
    }

    async mergeDuplicateLeads(userId: string, primaryId: number, duplicateIds: number[]): Promise<{ merged: number }> {
        const ids = Array.from(new Set([primaryId, ...duplicateIds]));
        const leads = await this.getLeadsByIdsForUser(ids, userId);
        const primary = leads.find(lead => Number(lead.id) === Number(primaryId));
        if (!primary) throw new Error('Lead chính không tồn tại');
        const duplicates = leads.filter(lead => Number(lead.id) !== Number(primaryId));
        if (duplicates.length === 0) return { merged: 0 };

        const enriched: Record<string, unknown> = {};
        for (const field of ['phone', 'email', 'website', 'address', 'category', 'thumbnail_url', 'opening_hours'] as const) {
            if (!(primary as any)[field]) {
                const donor = duplicates.find(lead => (lead as any)[field]);
                if (donor) enriched[field] = (donor as any)[field];
            }
        }
        if (!primary.rating) {
            const donor = duplicates.find(lead => lead.rating);
            if (donor) enriched.rating = donor.rating;
        }
        if (!primary.review_count) {
            const donor = duplicates.find(lead => lead.review_count);
            if (donor) enriched.review_count = donor.review_count;
        }

        const duplicateIds2 = duplicates.map(lead => Number(lead.id));

        // Preferred path: single atomic RPC (enrich + history + delete in one txn).
        const { data: rpcData, error: rpcErr } = await this.client.rpc('merge_duplicate_leads_atomic', {
            p_user_id: userId,
            p_primary_id: Number(primaryId),
            p_duplicate_ids: duplicateIds2,
            p_enriched: enriched,
        });
        if (!rpcErr) {
            return { merged: typeof rpcData === 'number' ? rpcData : duplicateIds2.length };
        }
        // If the RPC genuinely failed (not just "missing function"), do NOT fall
        // back to a non-atomic delete — surface the error so we never lose data.
        const rpcMsg = rpcErr.message || String(rpcErr);
        const rpcMissing = /merge_duplicate_leads_atomic|does not exist|not find|schema cache|function/i.test(rpcMsg);
        if (!rpcMissing) {
            throw new Error(`mergeDuplicateLeads(rpc): ${rpcMsg}`);
        }
        logger.warn(`mergeDuplicateLeads: atomic RPC unavailable, using guarded fallback (${rpcMsg})`);

        // Fallback (pre-migration): enrich the primary FIRST and verify it
        // succeeded before deleting anything. Never delete if enrich failed.
        if (Object.keys(enriched).length > 0) {
            const { data: updRows, error: updErr } = await this.client
                .from('leads')
                .update(enriched)
                .eq('id', primaryId)
                .eq('user_id', userId)
                .select('id');
            if (updErr) {
                throw new Error(`mergeDuplicateLeads(enrich): ${updErr.message}`);
            }
            if (!updRows || updRows.length === 0) {
                // Primary vanished or not owned — abort without deleting duplicates.
                throw new Error('mergeDuplicateLeads: primary update affected 0 rows — aborting, no deletion');
            }
        }

        // Best-effort provenance record. The Supabase client returns { error }
        // rather than throwing, so check it explicitly. If the table doesn't yet
        // exist (migration not applied), log and continue — the merge itself is
        // already safe thanks to the guarded enrich above.
        const { error: histErr } = await this.client.from('lead_merge_history').insert({
            user_id: userId,
            primary_id: primaryId,
            duplicate_ids: duplicateIds2,
            merged_fields: enriched,
        });
        if (histErr) {
            logger.warn(`mergeDuplicateLeads(history): ${histErr.message}`);
        }

        const { data, error } = await this.client.from('leads').delete().in('id', duplicateIds2).eq('user_id', userId).select('id');
        if (error) throw new Error(`mergeDuplicateLeads: ${error.message}`);
        return { merged: data?.length || 0 };
    }

    async enqueueDataCleaningTask(userId: string, jobId: string, priority = 5): Promise<any | null> {
        const { data, error } = await this.client.from('data_cleaning_tasks').upsert({
            user_id: userId,
            job_id: jobId,
            task_type: 'job_cleanup',
            status: 'pending',
            priority,
            updated_at: new Date().toISOString(),
        }, { onConflict: 'job_id,task_type' }).select().maybeSingle();
        if (error) { logger.error(`enqueueDataCleaningTask: ${error.message}`); return null; }
        return data;
    }

    async claimNextDataCleaningTask(workerId: string): Promise<any | null> {
        const { data, error } = await this.client.rpc('claim_next_data_cleaning_task', { p_worker_id: workerId, p_lease_seconds: 300, p_max_attempts: 3 }).maybeSingle();
        if (error) { logger.error(`claimNextDataCleaningTask: ${error.message}`); return null; }
        return data;
    }

    async finishDataCleaningTask(taskId: string, status: 'completed' | 'failed' | 'skipped', summary: Record<string, unknown>, errorMessage?: string | null): Promise<void> {
        const { error } = await this.client.from('data_cleaning_tasks').update({
            status,
            result_summary: summary,
            error_message: errorMessage || null,
            leased_by: null,
            lease_expires_at: null,
            completed_at: status === 'completed' || status === 'skipped' ? new Date().toISOString() : null,
            updated_at: new Date().toISOString(),
        }).eq('id', taskId);
        if (error) logger.error(`finishDataCleaningTask: ${error.message}`);
    }

    async getDataCleaningTasks(userId: string, jobId?: string): Promise<any[]> {
        let query = this.client.from('data_cleaning_tasks').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(20);
        if (jobId) query = query.eq('job_id', jobId);
        const { data, error } = await query;
        if (error) { logger.error(`getDataCleaningTasks: ${error.message}`); return []; }
        return data || [];
    }

    async normalizeLeadsByJob(userId: string, jobId: string): Promise<{ scanned: number; updated: number; badThumbnails: number; normalizedWebsites: number }> {
        const leads = (await this.getLeadsByJob(jobId, 10000)).filter(lead => lead.user_id === userId);
        let updated = 0;
        let badThumbnails = 0;
        let normalizedWebsites = 0;
        for (const lead of leads) {
            const patch: Record<string, unknown> = {};
            const website = this.normalizeWebsiteUrl(lead.website);
            if (website !== (lead.website || null)) {
                patch.website = website;
                normalizedWebsites += 1;
            }
            if (lead.thumbnail_url && !this.isUsableThumbnailUrl(lead.thumbnail_url)) {
                patch.thumbnail_url = null;
                badThumbnails += 1;
            }
            const normalizedLead = { ...lead, website: patch.website !== undefined ? patch.website as string | null : lead.website, thumbnail_url: patch.thumbnail_url !== undefined ? null : lead.thumbnail_url };
            const quality = analyzeLeadQuality(normalizedLead as Lead);
            patch.quality_score = quality.score;
            patch.quality_label = quality.label;
            patch.phone_type = quality.phoneType;
            patch.phone_status = quality.phoneStatus;
            patch.email_status = quality.emailStatus;
            patch.quality_reasons = quality.reasons;
            patch.quality_breakdown = quality.breakdown;
            if (Object.keys(patch).length > 0 && lead.id) {
                const { error } = await this.client.from('leads').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', lead.id).eq('user_id', userId);
                if (!error) updated += 1;
            }
        }
        return { scanned: leads.length, updated, badThumbnails, normalizedWebsites };
    }

    private normalizeWebsiteUrl(value: string | null | undefined): string | null {
        if (!value) return null;
        const trimmed = value.trim();
        if (!trimmed || trimmed === '#') return null;
        try {
            const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
            url.hash = '';
            const pathname = url.pathname === '/' ? '' : url.pathname.replace(/\/$/, '');
            return `${url.protocol}//${url.hostname.toLowerCase()}${pathname}${url.search}`;
        } catch {
            return trimmed;
        }
    }

    private isUsableThumbnailUrl(value: string): boolean {
        const lower = value.toLowerCase();
        return /^https?:\/\//.test(value) && !lower.includes('maps.gstatic.com') && !lower.includes('staticmap') && !lower.includes('maptile') && !lower.includes('/vt?') && !lower.includes('logo');
    }

    // ==================== COVERAGE ENGINE ====================

    async upsertSearchTask(task: {
        jobId: string; userId?: string | null; keyword: string; location: string; normalizedLocation: string;
        source: string; priority: number; status?: string;
    }): Promise<string | null> {
        const { data, error } = await this.client.from('search_tasks').upsert({
            job_id: task.jobId,
            user_id: task.userId || null,
            keyword: task.keyword,
            location: task.location,
            normalized_location: task.normalizedLocation,
            source: task.source,
            priority: task.priority,
            status: task.status || 'pending',
        }, { onConflict: 'job_id,normalized_location', ignoreDuplicates: true }).select('id').maybeSingle();
        if (error) { logger.error(`upsertSearchTask: ${error.message}`); return null; }
        return data?.id || null;
    }

    async ensureSearchTasks(tasks: {
        jobId: string; userId?: string | null; keyword: string; location: string; normalizedLocation: string; source: string; priority: number;
    }[]): Promise<void> {
        if (tasks.length === 0) return;
        const records = tasks.map(task => ({
            job_id: task.jobId,
            user_id: task.userId || null,
            keyword: task.keyword,
            location: task.location,
            normalized_location: task.normalizedLocation,
            source: task.source,
            priority: task.priority,
            status: 'pending',
        }));
        const { error } = await this.client.from('search_tasks').upsert(records, { onConflict: 'job_id,normalized_location', ignoreDuplicates: true });
        if (error) logger.error(`ensureSearchTasks: ${error.message}`);
    }

    async claimNextSearchTask(jobId: string, workerId: string): Promise<any | null> {
        try {
            const { data, error } = await this.client.rpc('claim_next_search_task', {
                p_job_id: jobId,
                p_worker_id: workerId,
                p_lease_seconds: 900,
                p_max_attempts: 3,
            }).maybeSingle();
            if (!error) return data || null;
        } catch {
            // Fallback below when migration has not been applied yet.
        }

        const { data: task } = await this.client.from('search_tasks')
            .select('*')
            .eq('job_id', jobId)
            .eq('status', 'pending')
            .order('priority', { ascending: false })
            .order('created_at', { ascending: true })
            .limit(1)
            .maybeSingle();
        if (!task) return null;

        const { data: claimed, error: claimErr } = await this.client.from('search_tasks').update({
            status: 'running',
            leased_by: workerId,
            lease_expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
            attempt_count: (task.attempt_count || 0) + 1,
            started_at: task.started_at || new Date().toISOString(),
            updated_at: new Date().toISOString(),
            error_message: null,
        }).eq('id', task.id).eq('status', 'pending').select('*').maybeSingle();
        if (claimErr) logger.error(`claimNextSearchTask: ${claimErr.message}`);
        return claimed || null;
    }

    async startSearchTask(taskId: string): Promise<void> {
        const { error } = await this.client.from('search_tasks').update({
            status: 'running',
            started_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
        }).eq('id', taskId);
        if (error) logger.error(`startSearchTask: ${error.message}`);
    }

    async completeSearchTask(taskId: string, stats: {
        rawCount: number; uniqueCount: number; duplicateCount: number; withPhone: number; withEmail: number; errorMessage?: string | null;
    }): Promise<void> {
        const { error } = await this.client.from('search_tasks').update({
            status: stats.errorMessage ? 'failed' : 'completed',
            raw_count: stats.rawCount,
            unique_count: stats.uniqueCount,
            duplicate_count: stats.duplicateCount,
            with_phone: stats.withPhone,
            with_email: stats.withEmail,
            error_message: stats.errorMessage || null,
            leased_by: null,
            lease_expires_at: null,
            completed_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
        }).eq('id', taskId);
        if (error) logger.error(`completeSearchTask: ${error.message}`);
    }

    async addCoverageEvent(event: { jobId: string; searchTaskId?: string | null; eventType: string; message?: string; data?: Record<string, unknown> }): Promise<void> {
        const { error } = await this.client.from('coverage_events').insert({
            job_id: event.jobId,
            search_task_id: event.searchTaskId || null,
            event_type: event.eventType,
            message: event.message || null,
            data: event.data || {},
        });
        if (error) logger.error(`addCoverageEvent: ${error.message}`);
    }

    private summarizeCoverageTasks(tasks: any[]): Record<string, number> {
        return tasks.reduce((acc: Record<string, number>, task: any) => {
            acc.total += 1;
            acc[task.status] = (acc[task.status] || 0) + 1;
            acc.raw_count += task.raw_count || 0;
            acc.unique_count += task.unique_count || 0;
            acc.duplicate_count += task.duplicate_count || 0;
            acc.with_phone += task.with_phone || 0;
            acc.with_email += task.with_email || 0;
            return acc;
        }, { total: 0, pending: 0, running: 0, completed: 0, failed: 0, skipped: 0, raw_count: 0, unique_count: 0, duplicate_count: 0, with_phone: 0, with_email: 0 });
    }

    private buildCoverageReport(tasks: any[], job?: ScrapeJob | null): Record<string, unknown> {
        const completed = tasks.filter(task => task.status === 'completed');
        const grouped = (field: 'keyword' | 'location') => {
            const rows = Array.from(tasks.reduce((acc: Map<string, any>, task: any) => {
                const key = task[field] || 'N/A';
                const item = acc.get(key) || { name: key, total: 0, completed: 0, raw_count: 0, unique_count: 0, duplicate_count: 0, with_phone: 0, with_email: 0 };
                item.total += 1;
                if (task.status === 'completed') item.completed += 1;
                item.raw_count += task.raw_count || 0;
                item.unique_count += task.unique_count || 0;
                item.duplicate_count += task.duplicate_count || 0;
                item.with_phone += task.with_phone || 0;
                item.with_email += task.with_email || 0;
                acc.set(key, item);
                return acc;
            }, new Map<string, any>()).values());
            return rows
                .map(row => ({
                    ...row,
                    duplicate_rate: row.raw_count > 0 ? Math.round((row.duplicate_count / row.raw_count) * 100) : 0,
                    phone_rate: row.unique_count > 0 ? Math.round((row.with_phone / row.unique_count) * 100) : 0,
                }))
                .sort((a, b) => b.unique_count - a.unique_count || b.raw_count - a.raw_count);
        };

        const byKeyword = grouped('keyword');
        const byLocation = grouped('location');
        const bestKeyword = byKeyword[0] || null;
        const bestLocation = byLocation[0] || null;
        const lowYieldTasks = completed.filter(task => (task.unique_count || 0) === 0 || ((task.unique_count || 0) <= 2 && (task.duplicate_count || 0) >= (task.unique_count || 0) * 2)).length;
        const rawTotal = completed.reduce((sum, task) => sum + (task.raw_count || 0), 0);
        const duplicateTotal = completed.reduce((sum, task) => sum + (task.duplicate_count || 0), 0);
        const duplicateRate = rawTotal > 0 ? Math.round((duplicateTotal / rawTotal) * 100) : 0;
        const target = job?.limit_count || 0;
        const found = job?.leads_found || job?.total_found || completed.reduce((sum, task) => sum + (task.unique_count || 0), 0);
        const targetGap = target > 0 ? Math.max(0, target - found) : 0;
        const insights: string[] = [];

        if (targetGap > 0) insights.push(`Còn thiếu ${targetGap}/${target} lead so với target.`);
        if (bestKeyword) insights.push(`Từ khóa hiệu quả nhất: ${bestKeyword.name} (${bestKeyword.unique_count} unique).`);
        if (bestLocation) insights.push(`Khu vực hiệu quả nhất: ${bestLocation.name} (${bestLocation.unique_count} unique).`);
        if (duplicateRate >= 50) insights.push(`Tỷ lệ trùng cao ${duplicateRate}%, nên mở rộng keyword/khu vực khác hoặc giảm nhánh tương tự.`);
        if (lowYieldTasks > 0) insights.push(`${lowYieldTasks} nhánh yield thấp, Google Maps có thể đã bão hòa kết quả.`);
        const skippedSmartStop = tasks.filter(task => task.status === 'skipped' && /yield thấp|Smart Stop/i.test(task.error_message || '')).length;
        if (skippedSmartStop > 0) insights.push(`Smart Stop đã bỏ qua ${skippedSmartStop} task yield thấp để tiết kiệm tài nguyên.`);
        const adaptiveTasks = tasks.filter(task => /adaptive_wave/i.test(task.source || '')).length;
        if (adaptiveTasks > 0) insights.push(`Adaptive Coverage đã tạo ${adaptiveTasks} task wave 2 để bù thiếu target.`);
        if (!insights.length && completed.length > 0) insights.push('Coverage đang ổn, các nhánh có yield hợp lệ.');

        return { byKeyword, byLocation, bestKeyword, bestLocation, lowYieldTasks, duplicateRate, targetGap, adaptiveTasks, insights };
    }

    async getSearchTasksByJob(jobId: string): Promise<any[]> {
        const { data, error } = await this.client.from('search_tasks').select('*').eq('job_id', jobId).order('priority', { ascending: false });
        if (error) { logger.error(`getSearchTasksByJob: ${error.message}`); return []; }
        return data || [];
    }

    async getJobsCoverageSummary(jobIds: string[]): Promise<Record<string, Record<string, number>>> {
        if (jobIds.length === 0) return {};
        const { data, error } = await this.client.from('search_tasks')
            .select('job_id,status,raw_count,unique_count,duplicate_count,with_phone,with_email')
            .in('job_id', jobIds);
        if (error) { logger.error(`getJobsCoverageSummary: ${error.message}`); return {}; }
        const grouped = (data || []).reduce((acc: Record<string, any[]>, task: any) => {
            if (!acc[task.job_id]) acc[task.job_id] = [];
            acc[task.job_id].push(task);
            return acc;
        }, {});
        return Object.fromEntries(Object.entries(grouped).map(([jobId, tasks]) => [jobId, this.summarizeCoverageTasks(tasks as any[])]));
    }

    async retrySearchTask(jobId: string, taskId: string): Promise<boolean> {
        const { data, error } = await this.client.from('search_tasks').update({
            status: 'pending',
            leased_by: null,
            lease_expires_at: null,
            error_message: null,
            updated_at: new Date().toISOString(),
        }).eq('id', taskId).eq('job_id', jobId).select('id').maybeSingle();
        if (error) { logger.error(`retrySearchTask: ${error.message}`); return false; }
        if (data) {
            await this.addCoverageEvent({ jobId, searchTaskId: taskId, eventType: 'search_task_retry_requested', message: 'Yêu cầu chạy lại coverage task' });
        }
        return Boolean(data);
    }

    async retryFailedSearchTasks(jobId: string): Promise<number> {
        const { data, error } = await this.client.from('search_tasks').update({
            status: 'pending',
            leased_by: null,
            lease_expires_at: null,
            error_message: null,
            updated_at: new Date().toISOString(),
        }).eq('job_id', jobId).in('status', ['failed', 'skipped']).select('id');
        if (error) { logger.error(`retryFailedSearchTasks: ${error.message}`); return 0; }
        await this.addCoverageEvent({ jobId, eventType: 'search_tasks_retry_failed_requested', message: 'Yêu cầu chạy lại tất cả coverage task lỗi', data: { count: data?.length || 0 } });
        return data?.length || 0;
    }

    async skipSearchTask(jobId: string, taskId: string, reason = 'Người dùng bỏ qua task'): Promise<boolean> {
        const { data, error } = await this.client.from('search_tasks').update({
            status: 'skipped',
            leased_by: null,
            lease_expires_at: null,
            error_message: reason,
            completed_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
        }).eq('id', taskId).eq('job_id', jobId).select('id').maybeSingle();
        if (error) { logger.error(`skipSearchTask: ${error.message}`); return false; }
        if (data) {
            await this.addCoverageEvent({ jobId, searchTaskId: taskId, eventType: 'search_task_skipped', message: reason });
        }
        return Boolean(data);
    }

    async retryJob(jobId: string): Promise<{ resetTasks: number }> {
        const { data: tasks, error: taskError } = await this.client.from('search_tasks').update({
            status: 'pending',
            leased_by: null,
            lease_expires_at: null,
            error_message: null,
            updated_at: new Date().toISOString(),
        }).eq('job_id', jobId).in('status', ['running', 'failed', 'skipped']).select('id');
        if (taskError) logger.error(`retryJob reset tasks: ${taskError.message}`);

        const { error: jobError } = await this.client.from('scrape_jobs').update({
            status: 'queued',
            worker_id: null,
            claimed_at: null,
            completed_at: null,
            last_heartbeat: null,
            progress: 5,
            error_message: null,
        }).eq('id', jobId);
        if (jobError) throw new Error(`retryJob: ${jobError.message}`);

        await this.addCoverageEvent({
            jobId,
            eventType: 'job_retry_requested',
            message: 'Người dùng yêu cầu chạy tiếp job bị gián đoạn',
            data: { resetTasks: tasks?.length || 0 },
        });
        return { resetTasks: tasks?.length || 0 };
    }

    async getJobCoverage(jobId: string, job?: ScrapeJob | null): Promise<{ tasks: any[]; events: any[]; summary: Record<string, number>; report: Record<string, unknown> }> {
        const [{ data: tasks, error: taskError }, { data: events, error: eventError }] = await Promise.all([
            this.client.from('search_tasks').select('*').eq('job_id', jobId).order('priority', { ascending: false }).order('created_at', { ascending: true }),
            this.client.from('coverage_events').select('*').eq('job_id', jobId).order('created_at', { ascending: false }).limit(50),
        ]);
        if (taskError) logger.error(`getJobCoverage tasks: ${taskError.message}`);
        if (eventError) logger.error(`getJobCoverage events: ${eventError.message}`);
        const rows = tasks || [];
        return { tasks: rows, events: events || [], summary: this.summarizeCoverageTasks(rows), report: this.buildCoverageReport(rows, job) };
    }

    // ==================== GOOGLE OAUTH ACCOUNTS ====================

    async upsertGoogleAccount(userId: string, input: {
        providerUserId?: string | null; email?: string | null; name?: string | null; avatarUrl?: string | null;
        accessToken?: string | null; refreshToken?: string | null; expiresAt?: string | null; scopes?: string[];
    }): Promise<any | null> {
        const record: Record<string, unknown> = {
            user_id: userId,
            provider: 'google',
            provider_user_id: input.providerUserId || null,
            provider_email: input.email || null,
            provider_name: input.name || null,
            avatar_url: input.avatarUrl || null,
            access_token_encrypted: encryptToken(input.accessToken, config.google.tokenEncryptionKey),
            expires_at: input.expiresAt || null,
            scopes: input.scopes || [],
            status: 'connected',
            last_error: null,
            updated_at: new Date().toISOString(),
        };
        if (input.refreshToken) {
            record.refresh_token_encrypted = encryptToken(input.refreshToken, config.google.tokenEncryptionKey);
        }
        const { data, error } = await this.client.from('integration_accounts')
            .upsert(record, { onConflict: 'user_id,provider' })
            .select('id,user_id,provider,provider_user_id,provider_email,provider_name,avatar_url,expires_at,scopes,status,created_at,updated_at')
            .maybeSingle();
        if (error) { logger.error(`upsertGoogleAccount: ${error.message}`); return null; }
        return data;
    }

    async getGoogleAccount(userId: string): Promise<any | null> {
        const { data, error } = await this.client.from('integration_accounts')
            .select('id,user_id,provider,provider_user_id,provider_email,provider_name,avatar_url,expires_at,scopes,status,created_at,updated_at')
            .eq('user_id', userId)
            .eq('provider', 'google')
            .maybeSingle();
        if (error) { logger.error(`getGoogleAccount: ${error.message}`); return null; }
        return data;
    }

    async getGoogleAccountWithTokens(userId: string): Promise<any | null> {
        const { data, error } = await this.client.from('integration_accounts')
            .select('*')
            .eq('user_id', userId)
            .eq('provider', 'google')
            .eq('status', 'connected')
            .maybeSingle();
        if (error || !data) { if (error) logger.error(`getGoogleAccountWithTokens: ${error.message}`); return null; }
        return {
            ...data,
            access_token: decryptToken(data.access_token_encrypted, config.google.tokenEncryptionKey),
            refresh_token: decryptToken(data.refresh_token_encrypted, config.google.tokenEncryptionKey),
        };
    }

    async updateGoogleTokens(userId: string, input: { accessToken?: string | null; refreshToken?: string | null; expiresAt?: string | null; lastError?: string | null }): Promise<void> {
        const update: Record<string, unknown> = { updated_at: new Date().toISOString(), last_error: input.lastError || null };
        if (input.accessToken) update.access_token_encrypted = encryptToken(input.accessToken, config.google.tokenEncryptionKey);
        if (input.refreshToken) update.refresh_token_encrypted = encryptToken(input.refreshToken, config.google.tokenEncryptionKey);
        if (input.expiresAt) update.expires_at = input.expiresAt;
        const { error } = await this.client.from('integration_accounts')
            .update(update)
            .eq('user_id', userId)
            .eq('provider', 'google');
        if (error) logger.error(`updateGoogleTokens: ${error.message}`);
    }

    async disconnectGoogleAccount(userId: string): Promise<boolean> {
        const { error } = await this.client.from('integration_accounts')
            .update({ status: 'revoked', access_token_encrypted: null, refresh_token_encrypted: null, updated_at: new Date().toISOString() })
            .eq('user_id', userId)
            .eq('provider', 'google');
        if (error) { logger.error(`disconnectGoogleAccount: ${error.message}`); return false; }
        return true;
    }

    // ==================== INTEGRATION HUB ====================

    private readonly integrationSecretKeys = ['apiKey', 'clientSecret', 'webhookUrl'];

    private encryptIntegrationConfig(integrationConfig: any = {}): any {
        const encrypted = { ...integrationConfig };
        for (const key of this.integrationSecretKeys) {
            const value = encrypted[key];
            if (typeof value === 'string' && value && value !== '********' && !value.startsWith('enc:')) {
                encrypted[key] = `enc:${encryptToken(value, config.google.tokenEncryptionKey)}`;
            }
        }
        return encrypted;
    }

    private decryptIntegrationConfig(integrationConfig: any = {}): any {
        const decrypted = { ...integrationConfig };
        for (const key of this.integrationSecretKeys) {
            const value = decrypted[key];
            if (typeof value === 'string' && value.startsWith('enc:')) {
                decrypted[key] = decryptToken(value.slice(4), config.google.tokenEncryptionKey);
            }
        }
        return decrypted;
    }

    private maskIntegrationConfig(config: any = {}): any {
        const masked = { ...config };
        for (const key of ['apiKey', 'clientSecret', 'webhookUrl']) {
            if (masked[key]) masked[key] = '********';
        }
        return masked;
    }

    private maskIntegration(integration: any): any {
        return integration ? { ...integration, config: this.maskIntegrationConfig(integration.config) } : integration;
    }

    async getIntegrations(userId: string): Promise<any[]> {
        const { data, error } = await this.client.from('integrations')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });
        if (error) { logger.error(`getIntegrations: ${error.message}`); return []; }
        return (data || []).map((item) => this.maskIntegration(item));
    }

    async getAutoSyncIntegrations(userId: string): Promise<any[]> {
        const { data, error } = await this.client.from('integrations')
            .select('*')
            .eq('user_id', userId)
            .in('provider', ['google_sheets', 'webhook', 'crm'])
            .in('status', ['draft', 'active'])
            .eq('config->>mode', 'after_job_completed');
        if (error) { logger.error(`getAutoSyncIntegrations: ${error.message}`); return []; }
        return (data || []).map((item) => ({ ...item, config: this.decryptIntegrationConfig(item.config) }));
    }

    async upsertIntegration(userId: string, input: {
        id?: string; provider: string; name: string; status?: string; config?: Record<string, unknown>;
    }): Promise<any | null> {
        let config = input.config || {};
        if (input.id) {
            const existing = await this.getIntegrationRaw(userId, input.id);
            if (existing?.config) {
                config = { ...existing.config, ...config };
                for (const key of this.integrationSecretKeys) {
                    if ((input.config as any)?.[key] === '********') (config as any)[key] = existing.config[key];
                }
            }
        }
        const record = {
            ...(input.id ? { id: input.id } : {}),
            user_id: userId,
            provider: input.provider,
            name: input.name,
            status: input.status || 'draft',
            config: this.encryptIntegrationConfig(config),
            updated_at: new Date().toISOString(),
        };
        const { data, error } = await this.client.from('integrations')
            .upsert(record)
            .eq('user_id', userId)
            .select()
            .maybeSingle();
        if (error) { logger.error(`upsertIntegration: ${error.message}`); return null; }
        return this.maskIntegration(data);
    }

    async deleteIntegration(userId: string, id: string): Promise<boolean> {
        const { error } = await this.client.from('integrations').delete().eq('id', id).eq('user_id', userId);
        if (error) { logger.error(`deleteIntegration: ${error.message}`); return false; }
        return true;
    }

    private async getIntegrationRaw(userId: string, id: string): Promise<any | null> {
        const { data, error } = await this.client.from('integrations')
            .select('*')
            .eq('id', id)
            .eq('user_id', userId)
            .maybeSingle();
        if (error) { logger.error(`getIntegrationRaw: ${error.message}`); return null; }
        return data ? { ...data, config: this.decryptIntegrationConfig(data.config) } : null;
    }

    async getIntegration(userId: string, id: string): Promise<any | null> {
        return this.maskIntegration(await this.getIntegrationRaw(userId, id));
    }

    async getIntegrationForSync(userId: string, id: string): Promise<any | null> {
        return this.getIntegrationRaw(userId, id);
    }

    async createIntegrationRun(userId: string, input: {
        integrationId: string; status: string; preset: string; leadCount: number; errorMessage?: string | null; payloadSummary?: Record<string, unknown>;
    }): Promise<any | null> {
        const now = new Date().toISOString();
        const shouldRetry = input.status === 'failed' && Boolean(input.errorMessage);
        const { data, error } = await this.client.from('integration_runs').insert({
            integration_id: input.integrationId,
            user_id: userId,
            status: shouldRetry ? 'retrying' : input.status,
            preset: input.preset,
            lead_count: input.leadCount,
            error_message: input.errorMessage || null,
            attempt_count: 1,
            max_attempts: 3,
            next_retry_at: shouldRetry ? new Date(Date.now() + 60 * 1000).toISOString() : null,
            payload_summary: input.payloadSummary || {},
            started_at: now,
            completed_at: input.status === 'completed' ? now : null,
        }).select().maybeSingle();
        if (error) { logger.error(`createIntegrationRun: ${error.message}`); return null; }
        await this.client.from('integrations').update({
            last_sync_at: input.status === 'completed' ? now : null,
            last_error: input.errorMessage || null,
            status: input.errorMessage ? 'error' : 'active',
            updated_at: now,
        }).eq('id', input.integrationId).eq('user_id', userId);
        return data;
    }

    async retryIntegrationRun(userId: string, runId: string): Promise<any | null> {
        const { data: run, error: runError } = await this.client.from('integration_runs').select('*').eq('id', runId).eq('user_id', userId).maybeSingle();
        if (runError || !run) return null;
        const { data, error } = await this.client.from('integration_runs').update({
            status: 'queued',
            next_retry_at: new Date().toISOString(),
            error_message: null,
        }).eq('id', runId).eq('user_id', userId).select().maybeSingle();
        if (error) { logger.error(`retryIntegrationRun: ${error.message}`); return null; }
        return data;
    }

    async markIntegrationRunRunning(userId: string, runId: string): Promise<any | null> {
        const { data, error } = await this.client.from('integration_runs').update({
            status: 'running',
            started_at: new Date().toISOString(),
            error_message: null,
        }).eq('id', runId).eq('user_id', userId).in('status', ['queued', 'retrying']).select().maybeSingle();
        if (error) { logger.error(`markIntegrationRunRunning: ${error.message}`); return null; }
        return data;
    }

    async finishIntegrationRun(userId: string, runId: string, input: { status: 'completed' | 'failed'; leadCount?: number; errorMessage?: string | null }): Promise<any | null> {
        const now = new Date().toISOString();
        const { data: current } = await this.client.from('integration_runs').select('integration_id, attempt_count, max_attempts').eq('id', runId).eq('user_id', userId).maybeSingle();
        if (!current) return null;
        const attemptCount = Number(current.attempt_count || 1);
        const maxAttempts = Number(current.max_attempts || 3);
        const shouldRetry = input.status === 'failed' && attemptCount < maxAttempts;
        const { data, error } = await this.client.from('integration_runs').update({
            status: shouldRetry ? 'retrying' : input.status,
            lead_count: input.leadCount ?? undefined,
            error_message: input.errorMessage || null,
            attempt_count: input.status === 'failed' ? attemptCount + 1 : attemptCount,
            next_retry_at: shouldRetry ? new Date(Date.now() + Math.min(15, attemptCount) * 60 * 1000).toISOString() : null,
            completed_at: input.status === 'completed' || !shouldRetry ? now : null,
        }).eq('id', runId).eq('user_id', userId).select().maybeSingle();
        if (error) { logger.error(`finishIntegrationRun: ${error.message}`); return null; }
        await this.client.from('integrations').update({
            last_sync_at: input.status === 'completed' ? now : null,
            last_error: input.errorMessage || null,
            status: input.status === 'completed' ? 'active' : 'error',
            updated_at: now,
        }).eq('id', current.integration_id).eq('user_id', userId);
        return data;
    }

    async getRetryableIntegrationRuns(limit = 20): Promise<any[]> {
        const { data, error } = await this.client.from('integration_runs')
            .select('*, integrations(*)')
            .in('status', ['queued', 'retrying'])
            .lte('next_retry_at', new Date().toISOString())
            .lt('attempt_count', 3)
            .order('next_retry_at', { ascending: true })
            .limit(limit);
        if (error) { logger.error(`getRetryableIntegrationRuns: ${error.message}`); return []; }
        return data || [];
    }

    async getIntegrationRuns(userId: string, integrationId?: string): Promise<any[]> {
        let query = this.client.from('integration_runs')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(20);
        if (integrationId) query = query.eq('integration_id', integrationId);
        const { data, error } = await query;
        if (error) { logger.error(`getIntegrationRuns: ${error.message}`); return []; }
        return data || [];
    }

    // ==================== PROFILES ====================

    async getProfile(userId: string): Promise<Profile | null> {
        const { data, error } = await this.client.from('profiles').select('*').eq('id', userId).maybeSingle();
        if (error) return null;
        return data;
    }

    async updateProfile(userId: string, updates: { name?: string; tier?: string; avatar_url?: string }): Promise<void> {
        const { error } = await this.client.from('profiles').update(updates).eq('id', userId);
        if (error) logger.error(`updateProfile: ${error.message}`);
    }

    async getAllProfiles(): Promise<Profile[]> {
        const { data, error } = await this.client.from('profiles').select('*').order('created_at', { ascending: false });
        if (error) { logger.error(`getAllProfiles: ${error.message}`); return []; }
        return data || [];
    }

    async updateProfileTier(userId: string, tier: string): Promise<void> {
        const { error } = await this.client.from('profiles').update({ tier }).eq('id', userId);
        if (error) logger.error(`updateProfileTier: ${error.message}`);
    }

    // ==================== AUTH ====================

    async verifyToken(token: string): Promise<{ user: AuthUser } | null> {
        const { data, error } = await this.client.auth.getUser(token);
        if (error || !data.user) return null;
        return { user: { id: data.user.id, email: data.user.email } };
    }

    // ==================== HELPERS ====================

    private toRecord(lead: Partial<Lead>): Record<string, unknown> {
        let openingHours: unknown = null;
        if (lead.opening_hours) {
            try {
                openingHours = typeof lead.opening_hours === 'string'
                    ? JSON.parse(lead.opening_hours)
                    : lead.opening_hours;
            } catch {
                openingHours = { raw: lead.opening_hours };
            }
        }
        const normalizedLead = {
            ...lead,
            phone: lead.phone || null,
            email: formatEmailsForStorage(lead.email),
            website: lead.website || null,
            address: lead.address || null,
            category: lead.category || null,
            thumbnail_url: lead.thumbnail_url || null,
            opening_hours: openingHours as string | null,
            job_id: lead.job_id || null,
            user_id: lead.user_id || null,
        };
        const quality = analyzeLeadQuality(normalizedLead as Lead);

        return {
            google_place_id: lead.google_place_id,
            name: lead.name,
            phone: normalizedLead.phone,
            email: normalizedLead.email,
            website: normalizedLead.website,
            address: normalizedLead.address,
            rating: lead.rating,
            review_count: lead.review_count,
            category: normalizedLead.category,
            thumbnail_url: normalizedLead.thumbnail_url,
            latitude: lead.latitude,
            longitude: lead.longitude,
            opening_hours: openingHours,
            quality_score: quality.score,
            quality_label: quality.label,
            phone_type: quality.phoneType,
            phone_status: quality.phoneStatus,
            email_status: quality.emailStatus,
            quality_reasons: quality.reasons,
            quality_breakdown: quality.breakdown,
            search_keyword: lead.search_keyword,
            search_location: lead.search_location,
            job_id: normalizedLead.job_id,
            user_id: normalizedLead.user_id,
        };
    }

    async cleanupStaleJobs(): Promise<void> {
        const { data, error } = await this.client
            .from('scrape_jobs')
            .update({ status: 'interrupted' })
            .in('status', ['running', 'queued', 'pending'])
            .select();
        if (data && data.length > 0) {
            logger.info(`[SupabaseDB] Cleaned up ${data.length} stale jobs`);
        }
    }

    // ==================== REVENUE / ORDERS ====================

    async getOrders(userId?: string, page: number = 1, limit: number = 20): Promise<{ data: Order[], total: number }> {
        let query = this.client.from('orders').select('*', { count: 'exact' }).order('created_at', { ascending: false });
        if (userId) query = query.eq('user_id', userId);
        query = query.range((page - 1) * limit, page * limit - 1);
        const { data, error, count } = await query;
        if (error) { logger.error(`getOrders: ${error.message}`); return { data: [], total: 0 }; }
        return { data: (data || []) as Order[], total: count || 0 };
    }

    async getRevenueStats(): Promise<RevenueOverview> {
        const now = new Date();
        const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
        const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();
        const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59).toISOString();

        // Parallel queries for revenue metrics
        const [allPaid, monthPaid, lastMonthPaid] = await Promise.all([
            this.client.from('orders').select('amount').eq('status', 'paid'),
            this.client.from('orders').select('amount').eq('status', 'paid').gte('paid_at', thisMonthStart),
            this.client.from('orders').select('amount').eq('status', 'paid').gte('paid_at', lastMonthStart).lte('paid_at', lastMonthEnd),
        ]);

        const allAmounts = (allPaid.data || []) as { amount: number }[];
        const monthAmounts = (monthPaid.data || []) as { amount: number }[];
        const lastAmounts = (lastMonthPaid.data || []) as { amount: number }[];

        const totalRevenue = allAmounts.reduce((sum, o) => sum + (o.amount || 0), 0);
        const monthlyRevenue = monthAmounts.reduce((sum, o) => sum + (o.amount || 0), 0);
        const lastMonthRevenue = lastAmounts.reduce((sum, o) => sum + (o.amount || 0), 0);
        const totalOrders = allAmounts.length;
        const monthlyOrders = monthAmounts.length;
        const avgOrderValue = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;
        const growthPercent = lastMonthRevenue > 0
            ? +((monthlyRevenue - lastMonthRevenue) / lastMonthRevenue * 100).toFixed(1)
            : monthlyRevenue > 0 ? 100 : 0;

        return { totalRevenue, monthlyRevenue, totalOrders, monthlyOrders, avgOrderValue, growthPercent };
    }

    async getRevenueByMonth(months: number = 12): Promise<MonthlyRevenue[]> {
        const startDate = new Date();
        startDate.setMonth(startDate.getMonth() - months + 1);
        startDate.setDate(1);

        const { data, error } = await this.client
            .from('orders').select('amount, paid_at')
            .eq('status', 'paid')
            .gte('paid_at', startDate.toISOString())
            .order('paid_at', { ascending: true });

        if (error) { logger.error(`getRevenueByMonth: ${error.message}`); return []; }

        // Group by month
        const monthMap = new Map<string, { revenue: number; orders: number }>();
        for (let i = 0; i < months; i++) {
            const d = new Date();
            d.setMonth(d.getMonth() - months + 1 + i);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            monthMap.set(key, { revenue: 0, orders: 0 });
        }

        for (const row of (data || []) as { amount: number; paid_at: string }[]) {
            if (!row.paid_at) continue;
            const d = new Date(row.paid_at);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const entry = monthMap.get(key);
            if (entry) {
                entry.revenue += row.amount || 0;
                entry.orders++;
            }
        }

        return Array.from(monthMap.entries()).map(([month, stats]) => ({ month, ...stats }));
    }

    async getRevenueByPlan(): Promise<Record<string, { count: number; total: number }>> {
        const { data, error } = await this.client
            .from('orders').select('plan, amount')
            .eq('status', 'paid');

        if (error) { logger.error(`getRevenueByPlan: ${error.message}`); return {}; }

        const result: Record<string, { count: number; total: number }> = {};
        for (const row of (data || []) as { plan: string; amount: number }[]) {
            if (!result[row.plan]) result[row.plan] = { count: 0, total: 0 };
            result[row.plan].count++;
            result[row.plan].total += row.amount || 0;
        }
        return result;
    }

    close(): void {
        // Supabase client doesn't need explicit close
    }
}
