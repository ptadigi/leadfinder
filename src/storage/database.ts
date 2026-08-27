import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { Lead, ScrapeJob } from '../models/lead';
import { config } from '../config';
import logger from '../utils/logger';
import { randomUUID } from 'crypto';

/**
 * SQLite local database cho lưu trữ leads + jobs.
 * Hỗ trợ UPSERT trên google_place_id để tránh duplicate.
 */
export class LeadDatabase {
    private db: Database.Database;

    constructor(dbPath?: string) {
        const finalPath = dbPath || config.paths.database;
        const dir = path.dirname(finalPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        this.db = new Database(finalPath);
        this.db.pragma('journal_mode = WAL');
        this.initSchema();
        this.cleanupStaleJobs();
        logger.info(`[Database] Kết nối: ${finalPath}`);
    }

    /** Khi server restart → đánh dấu jobs "running/pending" cũ thành "interrupted" */
    private cleanupStaleJobs(): void {
        const result = this.db.prepare(
            `UPDATE scrape_jobs SET status = 'interrupted', completed_at = datetime('now') WHERE status IN ('running', 'pending')`
        ).run();
        if (result.changes > 0) {
            logger.info(`[Database] Cleanup: ${result.changes} stale jobs → interrupted`);
        }
    }

    private initSchema(): void {
        // Bảng Jobs
        this.db.exec(`
      CREATE TABLE IF NOT EXISTS scrape_jobs (
        id TEXT PRIMARY KEY,
        keyword TEXT NOT NULL,
        location TEXT NOT NULL,
        limit_count INTEGER DEFAULT 20,
        concurrency INTEGER DEFAULT 3,
        status TEXT DEFAULT 'pending',
        total_found INTEGER DEFAULT 0,
        with_phone INTEGER DEFAULT 0,
        with_email INTEGER DEFAULT 0,
        error_message TEXT,
        started_at TEXT,
        completed_at TEXT,
        created_at TEXT DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_jobs_status ON scrape_jobs(status);
      CREATE INDEX IF NOT EXISTS idx_jobs_created ON scrape_jobs(created_at);
    `);

        // Bảng Leads (base — không có job_id để tương thích DB cũ)
        this.db.exec(`
      CREATE TABLE IF NOT EXISTS leads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        google_place_id TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        website TEXT,
        address TEXT,
        rating REAL,
        review_count INTEGER,
        category TEXT,
        thumbnail_url TEXT,
        latitude REAL,
        longitude REAL,
        opening_hours TEXT,
        search_keyword TEXT,
        search_location TEXT,
        synced_to_cloud INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_leads_keyword ON leads(search_keyword);
      CREATE INDEX IF NOT EXISTS idx_leads_category ON leads(category);
      CREATE INDEX IF NOT EXISTS idx_leads_place_id ON leads(google_place_id);
      CREATE INDEX IF NOT EXISTS idx_leads_synced ON leads(synced_to_cloud);
    `);

        // Migration: thêm cột job_id nếu chưa có
        const columns = this.db.prepare("PRAGMA table_info(leads)").all() as { name: string }[];
        const hasJobId = columns.some(c => c.name === 'job_id');
        if (!hasJobId) {
            this.db.exec("ALTER TABLE leads ADD COLUMN job_id TEXT REFERENCES scrape_jobs(id)");
            logger.info('[Database] Migration: Đã thêm cột job_id vào bảng leads');
        }
        this.db.exec("CREATE INDEX IF NOT EXISTS idx_leads_job ON leads(job_id)");

        // Migration: Worker system columns
        const jobCols = this.db.prepare("PRAGMA table_info(scrape_jobs)").all() as { name: string }[];
        const jobColNames = new Set(jobCols.map(c => c.name));
        const workerMigrations: [string, string][] = [
            ['worker_id', 'ALTER TABLE scrape_jobs ADD COLUMN worker_id TEXT'],
            ['progress', 'ALTER TABLE scrape_jobs ADD COLUMN progress INTEGER DEFAULT 0'],
            ['leads_found', 'ALTER TABLE scrape_jobs ADD COLUMN leads_found INTEGER DEFAULT 0'],
            ['last_heartbeat', 'ALTER TABLE scrape_jobs ADD COLUMN last_heartbeat INTEGER'],
            ['priority', 'ALTER TABLE scrape_jobs ADD COLUMN priority INTEGER DEFAULT 5'],
            ['claimed_at', 'ALTER TABLE scrape_jobs ADD COLUMN claimed_at TEXT'],
        ];
        for (const [col, sql] of workerMigrations) {
            if (!jobColNames.has(col)) {
                this.db.exec(sql);
                logger.info(`[Database] Migration: Thêm cột ${col} vào scrape_jobs`);
            }
        }
        this.db.exec('CREATE INDEX IF NOT EXISTS idx_jobs_priority ON scrape_jobs(priority, created_at)');
        this.db.exec('CREATE INDEX IF NOT EXISTS idx_jobs_worker ON scrape_jobs(worker_id)');

        // Bảng API Keys
        this.db.exec(`
      CREATE TABLE IF NOT EXISTS api_keys (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        tier TEXT DEFAULT 'free',
        max_concurrent INTEGER DEFAULT 2,
        daily_limit INTEGER DEFAULT 50,
        requests_today INTEGER DEFAULT 0,
        last_reset TEXT,
        is_active INTEGER DEFAULT 1,
        created_at TEXT DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_apikeys_key ON api_keys(key);
    `);
    }

    // ==================== JOB METHODS ====================

    /** Tạo job mới, trả về jobId */
    createJob(keyword: string, location: string, limitCount: number, concurrency: number): string {
        const id = randomUUID();
        this.db.prepare(`
      INSERT INTO scrape_jobs (id, keyword, location, limit_count, concurrency, status, created_at)
      VALUES (?, ?, ?, ?, ?, 'pending', datetime('now'))
    `).run(id, keyword, location, limitCount, concurrency);
        logger.info(`[Database] Tạo Job: ${id} — "${keyword}" tại "${location}"`);
        return id;
    }

    /** Cập nhật status của job */
    updateJobStatus(jobId: string, status: string, extra?: Partial<ScrapeJob>): void {
        let sql = `UPDATE scrape_jobs SET status = ?`;
        const params: any[] = [status];

        if (status === 'running') {
            sql += `, started_at = datetime('now')`;
        }
        if (status === 'completed' || status === 'failed') {
            sql += `, completed_at = datetime('now')`;
        }
        if (extra?.total_found !== undefined) {
            sql += `, total_found = ?`;
            params.push(extra.total_found);
        }
        if (extra?.with_phone !== undefined) {
            sql += `, with_phone = ?`;
            params.push(extra.with_phone);
        }
        if (extra?.with_email !== undefined) {
            sql += `, with_email = ?`;
            params.push(extra.with_email);
        }
        if (extra?.error_message) {
            sql += `, error_message = ?`;
            params.push(extra.error_message);
        }

        sql += ` WHERE id = ?`;
        params.push(jobId);

        this.db.prepare(sql).run(...params);
    }

    /** Lấy 1 job theo ID */
    getJob(jobId: string): ScrapeJob | null {
        return (this.db.prepare('SELECT * FROM scrape_jobs WHERE id = ?').get(jobId) as ScrapeJob) || null;
    }

    /** Lấy danh sách jobs (mới nhất trước) */
    getJobs(limit = 50): ScrapeJob[] {
        return this.db.prepare('SELECT * FROM scrape_jobs ORDER BY created_at DESC LIMIT ?').all(limit) as ScrapeJob[];
    }

    /** Lấy leads theo job_id */
    getLeadsByJob(jobId: string): Lead[] {
        return this.db.prepare('SELECT * FROM leads WHERE job_id = ? ORDER BY created_at ASC').all(jobId) as Lead[];
    }

    // ==================== WORKER METHODS ====================

    /** Atomic claim: lấy job pending cũ nhất theo priority, gán cho worker */
    claimNextJob(workerId: string): ScrapeJob | null {
        const claim = this.db.transaction(() => {
            const job = this.db.prepare(`
                SELECT * FROM scrape_jobs 
                WHERE status = 'pending' AND worker_id IS NULL
                ORDER BY priority ASC, created_at ASC
                LIMIT 1
            `).get() as ScrapeJob | undefined;

            if (!job) return null;

            this.db.prepare(`
                UPDATE scrape_jobs 
                SET status = 'running', worker_id = ?, claimed_at = datetime('now'), 
                    started_at = datetime('now'), last_heartbeat = ?
                WHERE id = ? AND status = 'pending'
            `).run(workerId, Date.now(), job.id);

            return { ...job, status: 'running' as const, worker_id: workerId };
        });
        return claim();
    }

    /** Worker cập nhật tiến trình job */
    updateJobProgress(jobId: string, progress: number, leadsFound: number): void {
        this.db.prepare(`
            UPDATE scrape_jobs SET progress = ?, leads_found = ?, last_heartbeat = ?
            WHERE id = ?
        `).run(progress, leadsFound, Date.now(), jobId);
    }

    /** Worker gửi heartbeat */
    updateHeartbeat(jobId: string): void {
        this.db.prepare('UPDATE scrape_jobs SET last_heartbeat = ? WHERE id = ?').run(Date.now(), jobId);
    }

    /** Recover jobs bị stale (worker chết, heartbeat > 60s) */
    recoverStaleJobs(timeoutMs: number = 60000): number {
        const threshold = Date.now() - timeoutMs;
        const result = this.db.prepare(`
            UPDATE scrape_jobs SET status = 'pending', worker_id = NULL, claimed_at = NULL
            WHERE status = 'running' AND last_heartbeat < ? AND last_heartbeat IS NOT NULL
        `).run(threshold);
        if (result.changes > 0) {
            logger.warn(`[Database] Recovered ${result.changes} stale jobs`);
        }
        return result.changes;
    }

    /** Kiểm tra job có bị pause/cancel từ API không */
    getJobStatus(jobId: string): string | null {
        const row = this.db.prepare('SELECT status FROM scrape_jobs WHERE id = ?').get(jobId) as { status: string } | undefined;
        return row?.status ?? null;
    }

    /** Đếm jobs đang chạy của 1 worker */
    countRunningJobs(workerId: string): number {
        const row = this.db.prepare(`
            SELECT COUNT(*) as count FROM scrape_jobs WHERE worker_id = ? AND status = 'running'
        `).get(workerId) as { count: number };
        return row.count;
    }

    // ==================== API KEY METHODS ====================

    /** Tạo API key mới */
    createApiKey(name: string, tier: string = 'free'): string {
        const key = 'sk_' + randomUUID().replace(/-/g, '');
        const limits: Record<string, { max: number; daily: number }> = {
            free: { max: 1, daily: 3 },
            pro: { max: 5, daily: 50 },
            business: { max: 20, daily: 999999 },
        };
        const l = limits[tier] || limits.free;
        this.db.prepare(`
            INSERT INTO api_keys (key, name, tier, max_concurrent, daily_limit) VALUES (?, ?, ?, ?, ?)
        `).run(key, name, tier, l.max, l.daily);
        return key;
    }

    /** Validate API key, trả về info hoặc null */
    validateApiKey(key: string): any | null {
        return this.db.prepare('SELECT * FROM api_keys WHERE key = ? AND is_active = 1').get(key) || null;
    }

    /** Reset daily counter cho API key */
    resetDailyCounter(key: string, today: string): void {
        this.db.prepare('UPDATE api_keys SET requests_today = 0, last_reset = ? WHERE key = ?').run(today, key);
    }

    /** Tăng request counter */
    incrementRequestCounter(key: string): void {
        this.db.prepare('UPDATE api_keys SET requests_today = requests_today + 1 WHERE key = ?').run(key);
    }

    /** Lấy danh sách API keys (admin) */
    getApiKeys(): any[] {
        return this.db.prepare('SELECT id, key, name, tier, max_concurrent, daily_limit, requests_today, is_active, created_at FROM api_keys ORDER BY created_at DESC').all();
    }

    /** Deactivate API key */
    deactivateApiKey(key: string): void {
        this.db.prepare('UPDATE api_keys SET is_active = 0 WHERE key = ?').run(key);
    }

    // ==================== LEAD METHODS ====================

    /** Chèn hoặc cập nhật lead (UPSERT trên google_place_id). */
    upsertLead(lead: Partial<Lead>): void {
        const stmt = this.db.prepare(`
      INSERT INTO leads (google_place_id, name, phone, email, website, address, rating, review_count,
                          category, thumbnail_url, latitude, longitude, opening_hours,
                          search_keyword, search_location, job_id, synced_to_cloud, created_at, updated_at)
      VALUES (@google_place_id, @name, @phone, @email, @website, @address, @rating, @review_count,
              @category, @thumbnail_url, @latitude, @longitude, @opening_hours,
              @search_keyword, @search_location, @job_id, 0, @created_at, @updated_at)
      ON CONFLICT(google_place_id) DO UPDATE SET
        name = excluded.name,
        phone = COALESCE(excluded.phone, leads.phone),
        email = COALESCE(excluded.email, leads.email),
        website = COALESCE(excluded.website, leads.website),
        address = COALESCE(excluded.address, leads.address),
        rating = COALESCE(excluded.rating, leads.rating),
        review_count = COALESCE(excluded.review_count, leads.review_count),
        category = COALESCE(excluded.category, leads.category),
        thumbnail_url = COALESCE(excluded.thumbnail_url, leads.thumbnail_url),
        latitude = COALESCE(excluded.latitude, leads.latitude),
        longitude = COALESCE(excluded.longitude, leads.longitude),
        opening_hours = COALESCE(excluded.opening_hours, leads.opening_hours),
        job_id = COALESCE(excluded.job_id, leads.job_id),
        synced_to_cloud = 0,
        updated_at = datetime('now')
    `);

        stmt.run({
            google_place_id: lead.google_place_id || '',
            name: lead.name || '',
            phone: lead.phone || null,
            email: lead.email || null,
            website: lead.website || null,
            address: lead.address || null,
            rating: lead.rating || null,
            review_count: lead.review_count || null,
            category: lead.category || null,
            thumbnail_url: lead.thumbnail_url || null,
            latitude: lead.latitude || null,
            longitude: lead.longitude || null,
            opening_hours: lead.opening_hours || null,
            search_keyword: lead.search_keyword || '',
            search_location: lead.search_location || '',
            job_id: lead.job_id || null,
            created_at: lead.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString(),
        });
    }

    /** Chèn nhiều leads trong 1 transaction (nhanh hơn nhiều). */
    upsertMany(leads: Partial<Lead>[]): number {
        const insertMany = this.db.transaction((items: Partial<Lead>[]) => {
            for (const lead of items) {
                this.upsertLead(lead);
            }
            return items.length;
        });
        const count = insertMany(leads);
        logger.info(`[Database] Upserted ${count} leads`);
        return count;
    }

    getUnsynced(): Lead[] {
        return this.db.prepare('SELECT * FROM leads WHERE synced_to_cloud = 0').all() as Lead[];
    }

    markSynced(ids: number[]): void {
        const placeholders = ids.map(() => '?').join(',');
        this.db.prepare(`UPDATE leads SET synced_to_cloud = 1 WHERE id IN (${placeholders})`).run(...ids);
    }

    getByKeyword(keyword: string): Lead[] {
        return this.db.prepare('SELECT * FROM leads WHERE search_keyword LIKE ?').all(`%${keyword}%`) as Lead[];
    }

    getAll(): Lead[] {
        return this.db.prepare('SELECT * FROM leads ORDER BY created_at DESC').all() as Lead[];
    }

    count(): number {
        const row = this.db.prepare('SELECT COUNT(*) as count FROM leads').get() as { count: number };
        return row.count;
    }

    /** Lấy leads theo danh sách IDs (cho export selected) */
    getLeadsByIds(ids: (string | number)[]): Lead[] {
        const placeholders = ids.map(() => '?').join(',');
        return this.db.prepare(`SELECT * FROM leads WHERE id IN (${placeholders})`).all(...ids) as Lead[];
    }

    /** Xóa tất cả leads theo job_id (dùng khi stop/cancel job) */
    deleteLeadsByJob(jobId: string): number {
        const result = this.db.prepare('DELETE FROM leads WHERE job_id = ?').run(jobId);
        logger.info(`[Database] Đã xóa ${result.changes} leads của Job: ${jobId}`);
        return result.changes;
    }

    close(): void {
        this.db.close();
        logger.info('[Database] Đã đóng kết nối');
    }
}
