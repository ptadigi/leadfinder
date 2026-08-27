import { BrowserManager } from './browser/browser-manager';
import { ProxyRotator } from './browser/proxy-rotator';
import { MapsScraper } from './scraper/maps-scraper';
import { LeadDatabase } from './storage/database';
import { ExcelExporter } from './storage/excel-exporter';
import { SupabaseSync } from './storage/supabase-sync';
import { Lead, ScrapeOptions } from './models/lead';
import { config } from './config';
import logger from './utils/logger';

/**
 * Danh sách quận/huyện phổ biến cho các thành phố lớn Việt Nam.
 * Dùng để phân chia query cho multi-worker tránh trùng lặp.
 */
const DISTRICT_QUALIFIERS: Record<string, string[]> = {
    'hà nội': ['quận Ba Đình', 'quận Hoàn Kiếm', 'quận Cầu Giấy', 'quận Đống Đa', 'quận Hai Bà Trưng', 'quận Thanh Xuân', 'quận Tây Hồ', 'quận Long Biên', 'quận Hoàng Mai', 'quận Nam Từ Liêm', 'quận Bắc Từ Liêm', 'quận Hà Đông'],
    'tp hcm': ['quận 1', 'quận 3', 'quận 5', 'quận 7', 'quận 10', 'quận Bình Thạnh', 'quận Phú Nhuận', 'quận Gò Vấp', 'quận Tân Bình', 'quận Tân Phú', 'quận Thủ Đức', 'quận Bình Tân'],
    'tp. hồ chí minh': ['quận 1', 'quận 3', 'quận 5', 'quận 7', 'quận 10', 'quận Bình Thạnh', 'quận Phú Nhuận', 'quận Gò Vấp', 'quận Tân Bình', 'quận Tân Phú', 'quận Thủ Đức', 'quận Bình Tân'],
    'hồ chí minh': ['quận 1', 'quận 3', 'quận 5', 'quận 7', 'quận 10', 'quận Bình Thạnh', 'quận Phú Nhuận', 'quận Gò Vấp', 'quận Tân Bình', 'quận Tân Phú', 'quận Thủ Đức', 'quận Bình Tân'],
    'đà nẵng': ['quận Hải Châu', 'quận Thanh Khê', 'quận Sơn Trà', 'quận Ngũ Hành Sơn', 'quận Liên Chiểu', 'quận Cẩm Lệ'],
};

/**
 * Controller chính — điều phối toàn bộ pipeline.
 * Hỗ trợ đa luồng thông minh: mỗi worker quét sub-query KHÁC NHAU để tránh trùng lặp.
 */
export class Controller {
    private db: LeadDatabase;
    private excelExporter: ExcelExporter;
    private supabaseSync: SupabaseSync;
    private browserManager: BrowserManager;
    private proxyRotator: ProxyRotator;

    constructor() {
        this.db = new LeadDatabase();
        this.excelExporter = new ExcelExporter();
        this.supabaseSync = new SupabaseSync();
        this.proxyRotator = new ProxyRotator();
        this.browserManager = new BrowserManager(this.proxyRotator);
    }

    /**
     * Sinh danh sách sub-queries cho đa luồng.
     * Mỗi worker sẽ quét một sub-query khác nhau (keyword + quận cụ thể).
     * VD: "spa Hà Nội" → ["spa quận Ba Đình", "spa quận Cầu Giấy", ...]
     */
    private generateSubQueries(keyword: string, location: string, count: number): Array<{ keyword: string; location: string }> {
        const locationLower = location.toLowerCase().trim();
        const districts = DISTRICT_QUALIFIERS[locationLower];

        if (districts && districts.length > 0) {
            // Có danh sách quận → phân chia mỗi worker 1 quận riêng
            const subQueries: Array<{ keyword: string; location: string }> = [];
            for (let i = 0; i < count && i < districts.length; i++) {
                subQueries.push({ keyword, location: `${districts[i]} ${location}` });
            }
            logger.info(`[Controller] Đa luồng thông minh: phân chia ${subQueries.length} quận cho ${count} workers`);
            return subQueries;
        }

        // Location không có sẵn danh sách quận → chỉ dùng 1 worker hiệu quả
        logger.warn(`[Controller] Location "${location}" chưa có danh sách quận → chạy 1 luồng để tránh trùng lặp`);
        return [{ keyword, location }];
    }

    /**
     * Pipeline quét chính — hỗ trợ chạy đa luồng THÔNG MINH.
     * Khi concurrency > 1:
     *   - Phân chia mỗi worker 1 quận/huyện cụ thể
     *   - Mỗi worker search query KHÁC NHAU → tránh trùng lặp hoàn toàn
     *   - Dedup cuối cùng bằng google_place_id để merge kết quả
     */
    async scrape(options: ScrapeOptions): Promise<Lead[]> {
        const { keyword, location, limit, extractEmails, headless, concurrency, jobId } = options;
        const allLeads: Lead[] = [];

        logger.info('═══════════════════════════════════════════');
        logger.info(`🔍 LEAD HUNTER — Bắt đầu quét`);
        logger.info(`   Keyword: ${keyword}`);
        logger.info(`   Location: ${location}`);
        logger.info(`   Limit: ${limit}`);
        logger.info(`   Email: ${extractEmails ? 'BẬT' : 'TẮT'}`);
        logger.info(`   Concurrency: ${concurrency} luồng`);
        logger.info('═══════════════════════════════════════════');

        try {
            if (concurrency <= 1) {
                // Single thread mode
                const leads = await this.scrapeWorker(keyword, location, limit, extractEmails, headless, 0, jobId);
                allLeads.push(...leads);
            } else {
                // Multi-thread mode THÔNG MINH: mỗi worker quét sub-query khác nhau
                const subQueries = this.generateSubQueries(keyword, location, concurrency);
                const actualConcurrency = subQueries.length;
                const limitPerWorker = Math.ceil(limit / actualConcurrency);

                logger.info(`[Controller] Phân chia: ${actualConcurrency} workers × ${limitPerWorker} leads/worker`);

                const workers: Promise<Lead[]>[] = [];
                for (let i = 0; i < actualConcurrency; i++) {
                    const sq = subQueries[i];
                    workers.push(
                        this.scrapeWorker(sq.keyword, sq.location, limitPerWorker, extractEmails, headless, i, jobId)
                    );
                }

                const results = await Promise.allSettled(workers);
                for (const result of results) {
                    if (result.status === 'fulfilled') {
                        allLeads.push(...result.value);
                    } else {
                        logger.error(`[Controller] Worker lỗi: ${result.reason}`);
                    }
                }
            }

            // Lưu vào SQLite
            if (allLeads.length > 0) {
                // Loại bỏ duplicates (theo google_place_id)
                const uniqueLeads = this.deduplicateLeads(allLeads);
                // Gán job_id + keyword gốc cho mỗi lead
                for (const lead of uniqueLeads) {
                    lead.job_id = jobId || null;
                    lead.search_keyword = keyword; // Keyword gốc, không phải sub-query
                }
                this.db.upsertMany(uniqueLeads);
                logger.info(`[Controller] Đã lưu ${uniqueLeads.length} leads (loại ${allLeads.length - uniqueLeads.length} trùng) → Job: ${jobId || 'N/A'}`);
            }

        } catch (error) {
            logger.error(`[Controller] Lỗi pipeline: ${error}`);
        } finally {
            await this.browserManager.close();
        }

        // Đếm unique
        const uniqueLeads = this.deduplicateLeads(allLeads);

        logger.info('═══════════════════════════════════════════');
        logger.info(`✅ KẾT QUẢ: ${uniqueLeads.length} leads (unique)`);
        logger.info(`   Có SĐT: ${uniqueLeads.filter(l => l.phone).length}`);
        logger.info(`   Có Email: ${uniqueLeads.filter(l => l.email).length}`);
        logger.info(`   Có Website: ${uniqueLeads.filter(l => l.website).length}`);
        logger.info('═══════════════════════════════════════════');

        return uniqueLeads;
    }

    /**
     * Worker quét — mỗi worker = 1 browser context riêng biệt + query riêng.
     */
    private async scrapeWorker(
        keyword: string,
        location: string,
        limit: number,
        extractEmails: boolean,
        headless: boolean,
        workerId: number = 0,
        jobId?: string
    ): Promise<Lead[]> {
        logger.info(`[Worker ${workerId}] Khởi tạo — Query: "${keyword} ${location}" (limit: ${limit})`);

        const { context, page } = workerId === 0
            ? await this.browserManager.launch(headless)
            : await this.browserManager.createNewContext(headless);

        const scraper = new MapsScraper();

        try {
            const leads = await scraper.scrape(page, keyword, location, limit, extractEmails, context, jobId);
            logger.info(`[Worker ${workerId}] Hoàn thành: ${leads.length} leads`);
            return leads;
        } catch (error) {
            logger.error(`[Worker ${workerId}] Lỗi: ${error}`);
            return [];
        } finally {
            await context.close();
        }
    }

    /**
     * Loại bỏ lead trùng lặp.
     * FIX: Dùng BOTH google_place_id VÀ normalized name+address để bắt trùng lặp
     * từ các search path khác nhau (cùng doanh nghiệp, khác URL).
     */
    private deduplicateLeads(leads: Lead[]): Lead[] {
        const byPlaceId = new Map<string, Lead>();
        const byNameAddr = new Map<string, Lead>();

        for (const lead of leads) {
            // Key 1: google_place_id (ưu tiên nếu có)
            if (lead.google_place_id) {
                if (byPlaceId.has(lead.google_place_id)) {
                    // Merge: giữ lại lead có nhiều thông tin hơn
                    const existing = byPlaceId.get(lead.google_place_id)!;
                    if (!existing.phone && lead.phone) existing.phone = lead.phone;
                    if (!existing.email && lead.email) existing.email = lead.email;
                    if (!existing.website && lead.website) existing.website = lead.website;
                    continue;
                }
            }

            // Key 2: normalized name + address (bắt trùng khi place_id khác nhau)
            const nameAddrKey = `${(lead.name || '').toLowerCase().trim()}|${(lead.address || '').toLowerCase().trim()}`;
            if (byNameAddr.has(nameAddrKey)) {
                const existing = byNameAddr.get(nameAddrKey)!;
                if (!existing.phone && lead.phone) existing.phone = lead.phone;
                if (!existing.email && lead.email) existing.email = lead.email;
                if (!existing.website && lead.website) existing.website = lead.website;
                continue;
            }

            // Chưa tồn tại → thêm mới
            if (lead.google_place_id) byPlaceId.set(lead.google_place_id, lead);
            byNameAddr.set(nameAddrKey, lead);
        }

        return Array.from(byNameAddr.values());
    }

    /**
     * Xuất leads ra file Excel.
     */
    async exportExcel(keyword?: string, outputPath?: string): Promise<string> {
        const leads = keyword ? this.db.getByKeyword(keyword) : this.db.getAll();

        if (leads.length === 0) {
            logger.warn('[Export] Không có dữ liệu để xuất');
            return '';
        }

        const filePath = await this.excelExporter.exportToExcel(leads, outputPath);
        return filePath;
    }

    /**
     * Đồng bộ dữ liệu lên Supabase.
     */
    async syncToSupabase(): Promise<number> {
        if (!this.supabaseSync.isConfigured()) {
            logger.warn('[Sync] Chưa cấu hình Supabase. Cài đặt SUPABASE_URL và SUPABASE_KEY trong .env');
            return 0;
        }

        const unsyncedLeads = this.db.getUnsynced();
        if (unsyncedLeads.length === 0) {
            logger.info('[Sync] Tất cả leads đã được đồng bộ');
            return 0;
        }

        logger.info(`[Sync] Đang đồng bộ ${unsyncedLeads.length} leads lên Supabase...`);
        const syncedCount = await this.supabaseSync.syncLeads(unsyncedLeads);

        // Đánh dấu synced trong SQLite
        if (syncedCount > 0) {
            const ids = unsyncedLeads.slice(0, syncedCount).map(l => l.id!);
            this.db.markSynced(ids);
        }

        return syncedCount;
    }

    /**
     * Lấy thống kê database.
     */
    getStats(): { total: number; withPhone: number; withEmail: number } {
        const all = this.db.getAll();
        return {
            total: all.length,
            withPhone: all.filter(l => l.phone).length,
            withEmail: all.filter(l => l.email).length,
        };
    }

    /**
     * Cleanup resources.
     */
    async cleanup(): Promise<void> {
        await this.browserManager.close();
        this.db.close();
    }
}
