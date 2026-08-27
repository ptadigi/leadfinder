import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Lead } from '../models/lead';
import { config } from '../config';
import logger from '../utils/logger';
import { retry } from '../utils/retry';

/**
 * Đồng bộ leads lên Supabase PostgreSQL.
 * 
 * Áp dụng supabase-postgres-best-practices:
 * - Batch UPSERT trên google_place_id (Rule: data-access — batch operations)
 * - JSONB cho opening_hours (Rule: advanced — JSONB optimization)
 * - Connection health check trước khi sync (Rule: conn — connection management)
 * - Retry với exponential backoff (Rule: conn — handle transient failures)
 * - Logging chi tiết (Rule: monitor — diagnostics)
 */
export class SupabaseSync {
    private client: SupabaseClient | null = null;
    private batchSize = 50; // Rule: data-access — avoid too large batches

    constructor() {
        if (config.supabase.url && config.supabase.anonKey) {
            this.client = createClient(config.supabase.url, config.supabase.anonKey, {
                auth: {
                    persistSession: false, // Server-side: không cần persist session
                    autoRefreshToken: false,
                },
                db: {
                    schema: 'public',
                },
            });
            logger.info(`[Supabase] Kết nối: ${config.supabase.url}`);
        } else {
            logger.warn('[Supabase] Chưa cấu hình SUPABASE_URL hoặc SUPABASE_KEY. Bỏ qua sync.');
        }
    }

    /**
     * Kiểm tra kết nối Supabase có hoạt động không.
     * Rule: conn — always verify connection before operations
     */
    async healthCheck(): Promise<boolean> {
        if (!this.client) return false;
        try {
            const { error } = await this.client.from('leads').select('id').limit(1);
            if (error) {
                // Bảng chưa tồn tại → cần chạy migration
                if (error.message.includes('does not exist') || error.code === '42P01') {
                    logger.warn('[Supabase] Bảng "leads" chưa tồn tại. Chạy migration SQL trong supabase/migration.sql');
                    return false;
                }
                logger.error(`[Supabase] Health check failed: ${error.message}`);
                return false;
            }
            logger.info('[Supabase] ✅ Health check passed');
            return true;
        } catch (err) {
            logger.error(`[Supabase] Health check exception: ${err}`);
            return false;
        }
    }

    isConfigured(): boolean {
        return this.client !== null;
    }

    /**
     * Đồng bộ danh sách leads lên Supabase.
     * Rule: data-access — batch operations, avoid N+1
     * Rule: conn — retry transient failures
     */
    async syncLeads(leads: Lead[]): Promise<number> {
        if (!this.client) {
            logger.warn('[Supabase] Chưa cấu hình. Bỏ qua sync.');
            return 0;
        }

        // Health check trước khi bắt đầu
        const healthy = await this.healthCheck();
        if (!healthy) {
            logger.error('[Supabase] Không thể kết nối. Bỏ qua sync.');
            return 0;
        }

        let syncedCount = 0;
        let failedCount = 0;
        const batches = this.chunk(leads, this.batchSize);
        const startTime = Date.now();

        logger.info(`[Supabase] Bắt đầu sync ${leads.length} leads (${batches.length} batches × ${this.batchSize})`);

        for (let i = 0; i < batches.length; i++) {
            const batch = batches[i];

            try {
                // Retry mỗi batch với exponential backoff
                await retry(
                    async () => {
                        const supabaseData = batch.map(lead => this.toSupabaseRecord(lead));

                        const { error } = await this.client!
                            .from('leads')
                            .upsert(supabaseData, {
                                onConflict: 'user_id,google_place_id',
                                ignoreDuplicates: false,
                            });

                        if (error) {
                            throw new Error(error.message);
                        }
                    },
                    { retries: 3, initialDelay: 1000, label: `Supabase batch ${i + 1}` }
                );

                syncedCount += batch.length;
                logger.info(`[Supabase] ✅ Batch ${i + 1}/${batches.length}: ${batch.length} records`);
            } catch (error) {
                failedCount += batch.length;
                logger.error(`[Supabase] ❌ Batch ${i + 1}/${batches.length} failed after retries: ${error}`);
            }
        }

        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        logger.info(`[Supabase] Hoàn thành trong ${elapsed}s — Synced: ${syncedCount}, Failed: ${failedCount}`);

        return syncedCount;
    }

    /**
     * Lấy thống kê từ Supabase (dùng view lead_stats nếu có).
     * Rule: monitor — diagnostics
     */
    async getStats(): Promise<{ total: number; withPhone: number; withEmail: number } | null> {
        if (!this.client) return null;

        try {
            // Thử dùng view lead_stats trước
            const { data, error } = await this.client
                .from('lead_stats')
                .select('*');

            if (!error && data) {
                const total = data.reduce((sum, row) => sum + (row.total || 0), 0);
                const withPhone = data.reduce((sum, row) => sum + (row.with_phone || 0), 0);
                const withEmail = data.reduce((sum, row) => sum + (row.with_email || 0), 0);
                return { total, withPhone, withEmail };
            }

            // Fallback: query trực tiếp
            const { count } = await this.client
                .from('leads')
                .select('*', { count: 'exact', head: true });

            return { total: count || 0, withPhone: 0, withEmail: 0 };
        } catch {
            return null;
        }
    }

    /**
     * Chuyển Lead object sang Supabase record format.
     * Rule: schema — JSONB cho opening_hours thay vì TEXT
     */
    private toSupabaseRecord(lead: Lead): Record<string, unknown> {
        let openingHours: unknown = null;
        if (lead.opening_hours) {
            try {
                // Nếu là JSON string → parse thành object cho JSONB column
                openingHours = typeof lead.opening_hours === 'string'
                    ? JSON.parse(lead.opening_hours)
                    : lead.opening_hours;
            } catch {
                // Nếu không parse được → wrap trong object
                openingHours = { raw: lead.opening_hours };
            }
        }

        return {
            google_place_id: lead.google_place_id,
            name: lead.name,
            phone: lead.phone || null,
            email: lead.email || null,
            website: lead.website || null,
            address: lead.address || null,
            rating: lead.rating,
            review_count: lead.review_count,
            category: lead.category || null,
            thumbnail_url: lead.thumbnail_url || null,
            latitude: lead.latitude,
            longitude: lead.longitude,
            opening_hours: openingHours,
            search_keyword: lead.search_keyword,
            search_location: lead.search_location,
            job_id: lead.job_id || null,
            user_id: lead.user_id || null,
        };
    }

    private chunk<T>(array: T[], size: number): T[][] {
        const chunks: T[][] = [];
        for (let i = 0; i < array.length; i += size) {
            chunks.push(array.slice(i, i + size));
        }
        return chunks;
    }
}
