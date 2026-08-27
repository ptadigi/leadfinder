import { MapsScraper } from '../scraper/maps-scraper';
import { SupabaseDB } from '../storage/supabase-db';
import { BrowserPool } from './browser-pool';
import { ScrapeJob, Lead } from '../models/lead';
import { config } from '../config';
import logger from '../utils/logger';
import { createCoveragePlan, normalizeLocationText } from '../utils/location-expander';
import { IntegrationAutoSyncService } from '../services/integration-auto-sync';
import { createAdaptiveCoverageQueries } from '../services/adaptive-coverage';

/**
 * Job Processor — xử lý 1 scrape job.
 * Mượn tab từ BrowserPool → chạy MapsScraper → lưu leads Supabase → trả tab.
 */
export class JobProcessor {
    private job: ScrapeJob;
    private db: SupabaseDB;
    private pool: BrowserPool;
    private workerId: string;
    private _aborted = false;
    private _paused = false;
    private _leadsFound = 0;
    private _withPhone = 0;  // FIX RC2: Track counters thay vì giữ array
    private _withEmail = 0;
    private _duplicateSkipped = 0;
    private _seenPlaceKeys = new Set<string>();
    private _activeCoverageLocation = '';
    private _autoSync: IntegrationAutoSyncService;

    constructor(job: ScrapeJob, db: SupabaseDB, pool: BrowserPool, workerId: string) {
        this.job = job;
        this.db = db;
        this.pool = pool;
        this.workerId = workerId;
        this._autoSync = new IntegrationAutoSyncService(db);
    }

    get leadsFound(): number { return this._leadsFound; }
    get isPaused(): boolean { return this._paused; }

    /** Pause job — scraper sẽ chờ */
    pause(): void {
        this._paused = true;
        logger.info(`[JobProcessor] Paused: ${this.job.id}`);
    }

    /** Resume job */
    resume(): void {
        this._paused = false;
        logger.info(`[JobProcessor] Resumed: ${this.job.id}`);
    }

    /** Abort job */
    abort(): void {
        this._aborted = true;
        this._paused = false;
        logger.info(`[JobProcessor] Aborted: ${this.job.id}`);
    }

    /**
     * Execute scrape job:
     * 1. Acquire tab from pool
     * 2. Run MapsScraper
     * 3. Save leads to Supabase (realtime via callback)
     * 4. Update job progress
     * 5. Release tab
     */
    private isValidJob(job: ScrapeJob): boolean {
        return Boolean(job.id && job.keyword && job.location && job.limit_count && job.limit_count > 0);
    }

    async execute(): Promise<void> {
        const { job } = this;
        if (!this.isValidJob(job)) {
            logger.error(`[JobProcessor] Refused invalid job payload: ${JSON.stringify(job)}`);
            return;
        }
        const tabLease = await this.pool.acquireTab();

        if (!tabLease) {
            await this.db.updateJobStatus(job.id, 'queued');
            logger.warn(`[JobProcessor] No tab available, re-queued: ${job.id}`);
            return;
        }

        // FIX RC5: Job-level timeout — tránh treo vĩnh viễn
        const maxTimeoutMs = Math.max(30 * 60 * 1000, (job.limit_count || 20) * 30 * 1000);
        let jobTimer: ReturnType<typeof setTimeout> | null = null;

        try {
            // Timeout guard
            const timeoutPromise = new Promise<never>((_, reject) => {
                jobTimer = setTimeout(() => {
                    this._aborted = true;
                    reject(new Error(`Job timeout after ${Math.round(maxTimeoutMs / 60000)} minutes`));
                }, maxTimeoutMs);
            });

            await Promise.race([
                this.executeCore(job, tabLease),
                timeoutPromise,
            ]);
        } catch (error) {
            if (!this._aborted) {
                await this.db.updateJobStatus(job.id, 'failed', { error_message: String(error) });
                logger.error(`[JobProcessor] ❌ Failed: ${job.id} — ${error}`);
            } else {
                // Timeout or manual abort
                await this.db.updateJobStatus(job.id, 'failed', {
                    error_message: `Job stopped: ${String(error)}`,
                });
                logger.warn(`[JobProcessor] ⏰ ${job.id} — ${error}`);
            }
        } finally {
            if (jobTimer) clearTimeout(jobTimer);
            await this.pool.releaseTab(tabLease);
        }
    }

    /**
     * Core execution logic — separated for timeout wrapping
     */
    private async executeCore(job: ScrapeJob, tabLease: { page: any; context: any; browserId: number }): Promise<void> {
        logger.info(`[JobProcessor] 🚀 Starting: "${job.keyword}" @ "${job.location}" (limit: ${job.limit_count}, worker: ${this.workerId})`);
        await this.db.updateJobProgress(job.id, 5, 0);

        const scraper = new MapsScraper();
        const coveragePlan = await createCoveragePlan(job.location, job.limit_count, job.keyword);
        const subLocations = coveragePlan.locations.map(item => item.location);
        await this.db.ensureSearchTasks(coveragePlan.queries.map(item => ({
            jobId: job.id,
            userId: job.user_id,
            keyword: item.keyword,
            location: item.location,
            normalizedLocation: item.normalizedLocation,
            source: item.source,
            priority: item.priority,
        })));
        logger.info(`[JobProcessor] Location resolution: level=${coveragePlan.resolution.level}, confidence=${coveragePlan.resolution.confidence.toFixed(2)}, province=${coveragePlan.resolution.province || 'N/A'}, district=${coveragePlan.resolution.district || 'N/A'}, ward=${coveragePlan.resolution.ward || 'N/A'}`);
        logger.info(`[JobProcessor] Coverage locations: ${coveragePlan.locations.length} nhánh, keywords=${coveragePlan.keywords.map(item => item.keyword).join(' | ')}, queries=${coveragePlan.queries.length}: ${subLocations.join(' | ')}`);

        const coverageYield = new Map<string, { unique: number; duplicates: number; withPhone: number; withEmail: number }>();
        const keywordYield = new Map<string, { tasks: number; lowYield: number; unique: number; duplicates: number }>();
        const locationYield = new Map<string, { tasks: number; lowYield: number; unique: number; duplicates: number }>();
        const blockedKeywords = new Set<string>();
        const blockedLocations = new Set<string>();
        let lowYieldStreak = 0;
        const maxLowYieldStreak = job.limit_count >= 500 ? 8 : job.limit_count >= 200 ? 5 : 3;
        const smartStopThreshold = job.limit_count >= 500 ? 3 : 2;
        const getYieldBucket = (map: Map<string, { tasks: number; lowYield: number; unique: number; duplicates: number }>, key: string) => {
            const current = map.get(key) || { tasks: 0, lowYield: 0, unique: 0, duplicates: 0 };
            map.set(key, current);
            return current;
        };
        const getLeadKey = (lead: Lead): string => {
            if (lead.google_place_id) return `place:${lead.google_place_id}`;
            if (lead.phone) return `phone:${lead.phone.replace(/\D/g, '')}`;
            return `name_addr:${`${lead.name || ''}|${lead.address || ''}`.toLowerCase().replace(/\s+/g, ' ').trim()}`;
        };

        // FIX RC2: Không giữ allLeads array — đã save realtime qua onLeadFound callback

        // === REAL-TIME: Save each unique lead to DB as soon as it's found ===
        const onLeadFound = async (lead: Lead) => {
            try {
                const leadKey = getLeadKey(lead);
                const activeStats = coverageYield.get(this._activeCoverageLocation) || { unique: 0, duplicates: 0, withPhone: 0, withEmail: 0 };
                if (this._seenPlaceKeys.has(leadKey)) {
                    this._duplicateSkipped++;
                    activeStats.duplicates++;
                    coverageYield.set(this._activeCoverageLocation, activeStats);
                    logger.info(`[JobProcessor] 🔁 Duplicate skipped (${this._activeCoverageLocation}): ${lead.name}`);
                    return;
                }
                this._seenPlaceKeys.add(leadKey);

                const record = {
                    ...lead,
                    job_id: job.id,
                    search_keyword: job.keyword,
                    search_location: job.location,
                    user_id: job.user_id || null,
                };
                const saveResult = await this.db.insertLeadAtomic(record, job.user_id || undefined);
                if (!saveResult.inserted) {
                    this._duplicateSkipped++;
                    activeStats.duplicates++;
                    coverageYield.set(this._activeCoverageLocation, activeStats);
                    logger.info(`[JobProcessor] 🔁 Duplicate skipped by DB (${this._activeCoverageLocation}): ${lead.name}`);
                    return;
                }
                this._leadsFound++;
                activeStats.unique++;
                if (saveResult.hasPhone) { this._withPhone++; activeStats.withPhone++; }
                if (saveResult.hasEmail) { this._withEmail++; activeStats.withEmail++; }
                coverageYield.set(this._activeCoverageLocation, activeStats);

                // Update progress in DB → SSE stream will see it
                const pct = Math.min(95, Math.round((this._leadsFound / (job.limit_count || 20)) * 100));
                await this.db.updateJobProgress(job.id, pct, this._leadsFound);
                logger.info(`[JobProcessor] 💾 Saved lead #${this._leadsFound}: ${lead.name}`);
            } catch (e) {
                logger.error(`[JobProcessor] Save lead error: ${e}`);
            }
        };

        let adaptiveWaveCreated = false;
        while (!this._aborted && this._leadsFound < job.limit_count) {
            const task = await this.db.claimNextSearchTask(job.id, this.workerId);
            if (!task) {
                if (!adaptiveWaveCreated && this._leadsFound < job.limit_count) {
                    const existingTasks = await this.db.getSearchTasksByJob(job.id);
                    const adaptiveQueries = createAdaptiveCoverageQueries({
                        keyword: job.keyword,
                        location: job.location,
                        target: job.limit_count,
                        found: this._leadsFound,
                        tasks: existingTasks,
                    });
                    if (adaptiveQueries.length > 0) {
                        adaptiveWaveCreated = true;
                        await this.db.ensureSearchTasks(adaptiveQueries.map(item => ({
                            jobId: job.id,
                            userId: job.user_id,
                            keyword: item.keyword,
                            location: item.location,
                            normalizedLocation: item.normalizedLocation,
                            source: item.source,
                            priority: item.priority,
                        })));
                        await this.db.addCoverageEvent({
                            jobId: job.id,
                            eventType: 'adaptive_wave_created',
                            message: `Adaptive Coverage tạo thêm ${adaptiveQueries.length} task để bù target`,
                            data: { target: job.limit_count, found: this._leadsFound, gap: job.limit_count - this._leadsFound, tasks: adaptiveQueries.length },
                        });
                        logger.info(`[JobProcessor] Adaptive Coverage created ${adaptiveQueries.length} second-wave tasks for gap ${job.limit_count - this._leadsFound}`);
                        continue;
                    }
                }
                logger.info(`[JobProcessor] Không còn coverage task pending để claim.`);
                break;
            }

            const subLoc = task.location;
            const taskKeyword = task.keyword || job.keyword;
            this._activeCoverageLocation = `${taskKeyword} @ ${subLoc}`;
            const taskId = task.id;
            if (blockedKeywords.has(taskKeyword) || blockedLocations.has(subLoc)) {
                const reason = blockedKeywords.has(taskKeyword)
                    ? `Keyword ${taskKeyword} yield thấp liên tục`
                    : `Khu vực ${subLoc} yield thấp liên tục`;
                await this.db.skipSearchTask(job.id, taskId, reason);
                await this.db.addCoverageEvent({
                    jobId: job.id,
                    searchTaskId: taskId,
                    eventType: 'search_task_smart_skipped',
                    message: `Smart Stop bỏ qua task: ${taskKeyword} @ ${subLoc}`,
                    data: { keyword: taskKeyword, location: subLoc, reason },
                });
                logger.warn(`[JobProcessor] Smart Stop skipped: ${taskKeyword} @ ${subLoc} — ${reason}`);
                continue;
            }
            await this.db.addCoverageEvent({
                jobId: job.id,
                searchTaskId: taskId,
                eventType: 'search_task_started',
                message: `Bắt đầu coverage task: ${taskKeyword} @ ${subLoc}`,
                data: { keyword: taskKeyword, location: subLoc, source: task.source, priority: task.priority, attempt: task.attempt_count },
            });
            const beforeUnique = this._leadsFound;
            const beforeDuplicates = this._duplicateSkipped;
            logger.info(`[JobProcessor] 📍 Đang quét nhánh: "${taskKeyword}" @ ${subLoc}`);
            const remaining = job.limit_count - this._leadsFound;

            await scraper.scrape(
                tabLease.page,
                taskKeyword,
                subLoc,
                remaining,
                config.scraping.extractEmails,
                tabLease.context,
                job.id,
                onLeadFound,
                job.concurrency,
                this._leadsFound,   // currentOffset
                job.limit_count     // globalLimit
            );

            const branchStats = coverageYield.get(subLoc) || { unique: 0, duplicates: 0, withPhone: 0, withEmail: 0 };
            const branchUnique = this._leadsFound - beforeUnique;
            const branchDuplicates = this._duplicateSkipped - beforeDuplicates;
            await this.db.completeSearchTask(taskId, {
                rawCount: branchUnique + branchDuplicates,
                uniqueCount: branchUnique,
                duplicateCount: branchDuplicates,
                withPhone: branchStats.withPhone,
                withEmail: branchStats.withEmail,
            });
            await this.db.addCoverageEvent({
                jobId: job.id,
                searchTaskId: taskId,
                eventType: 'search_task_completed',
                message: `Hoàn tất coverage task: ${taskKeyword} @ ${subLoc}`,
                data: { keyword: taskKeyword, location: subLoc, unique: branchUnique, duplicates: branchDuplicates, withPhone: branchStats.withPhone, withEmail: branchStats.withEmail },
            });
            const duplicateRate = branchUnique + branchDuplicates > 0
                ? branchDuplicates / (branchUnique + branchDuplicates)
                : 0;
            logger.info(`[JobProcessor] 📈 Coverage yield "${taskKeyword}" @ "${subLoc}": unique=${branchUnique}, duplicates=${branchDuplicates}, duplicateRate=${Math.round(duplicateRate * 100)}%, withPhone=${branchStats.withPhone}, withEmail=${branchStats.withEmail}`);

            const isLowYield = branchUnique === 0 || (branchUnique <= 2 && duplicateRate >= 0.8);
            const keywordStats = getYieldBucket(keywordYield, taskKeyword);
            const locationStats = getYieldBucket(locationYield, subLoc);
            keywordStats.tasks += 1;
            keywordStats.unique += branchUnique;
            keywordStats.duplicates += branchDuplicates;
            locationStats.tasks += 1;
            locationStats.unique += branchUnique;
            locationStats.duplicates += branchDuplicates;
            if (isLowYield) {
                lowYieldStreak++;
                keywordStats.lowYield += 1;
                locationStats.lowYield += 1;
                await this.db.addCoverageEvent({
                    jobId: job.id,
                    searchTaskId: taskId,
                    eventType: 'search_task_low_yield',
                    message: `Yield thấp: ${taskKeyword} @ ${subLoc}`,
                    data: { keyword: taskKeyword, location: subLoc, unique: branchUnique, duplicates: branchDuplicates, duplicateRate },
                });
            } else {
                lowYieldStreak = 0;
            }

            if (keywordStats.lowYield >= smartStopThreshold && keywordStats.unique <= smartStopThreshold * 2) {
                blockedKeywords.add(taskKeyword);
                logger.warn(`[JobProcessor] Smart Stop keyword: ${taskKeyword} lowYield=${keywordStats.lowYield}/${keywordStats.tasks}, unique=${keywordStats.unique}`);
            }
            if (locationStats.lowYield >= smartStopThreshold && locationStats.unique <= smartStopThreshold * 2) {
                blockedLocations.add(subLoc);
                logger.warn(`[JobProcessor] Smart Stop location: ${subLoc} lowYield=${locationStats.lowYield}/${locationStats.tasks}, unique=${locationStats.unique}`);
            }

            if (lowYieldStreak >= maxLowYieldStreak && this._leadsFound > 0) {
                logger.warn(`[JobProcessor] Coverage đang bão hòa: ${lowYieldStreak} nhánh liên tiếp yield thấp/trùng cao. Dừng mở rộng để tránh tốn tài nguyên.`);
                break;
            }

            // FIX RC6: Log memory usage giữa sub-locations
            const mem = process.memoryUsage();
            logger.info(`[JobProcessor] 📊 Memory: heap=${Math.round(mem.heapUsed/1024/1024)}MB rss=${Math.round(mem.rss/1024/1024)}MB | Leads: ${this._leadsFound}/${job.limit_count} | Duplicates skipped: ${this._duplicateSkipped}`);
        }

        if (!this._aborted) {
            const target = job.limit_count || 20;
            const finalProgress = this._leadsFound >= target
                ? 100
                : Math.max(5, Math.min(95, Math.round((this._leadsFound / target) * 100)));
            const finalStatus = this._leadsFound >= target ? 'completed' : this._leadsFound > 0 ? 'interrupted' : 'failed';
            const coveredBranches = coverageYield.size;
            const errorMessage = this._leadsFound >= target
                ? undefined
                : `Chỉ thu thập được ${this._leadsFound}/${target} unique leads sau ${coveredBranches}/${coveragePlan.locations.length} nhánh coverage. Bỏ qua ${this._duplicateSkipped} lead trùng. Google Maps có thể đã hết kết quả phù hợp, nhánh coverage bị bão hòa hoặc chặn tải thêm.`;

            await this.db.updateJobProgress(job.id, finalProgress, this._leadsFound);
            await this.db.updateJobStatus(job.id, finalStatus, {
                total_found: this._leadsFound,
                with_phone: this._withPhone,
                with_email: this._withEmail,
                error_message: errorMessage,
            });
            if (job.user_id && this._leadsFound > 0) {
                await this.db.enqueueDataCleaningTask(job.user_id, job.id, 8);
                logger.info(`[JobProcessor] Queued data cleaning for job ${job.id}`);
            }
            if (finalStatus === 'completed') {
                await this._autoSync.syncJobCompleted(job.user_id, job.id);
            }
            const yieldSummary = Array.from(coverageYield.entries())
                .map(([location, stats]) => `${location}: unique=${stats.unique}, duplicates=${stats.duplicates}`)
                .join(' | ');
            logger.info(`[JobProcessor] 📈 Coverage yield summary: ${yieldSummary || 'N/A'}`);
            logger.info(`[JobProcessor] ✅ Finished: ${job.id} — ${this._leadsFound}/${target} unique leads, duplicates skipped=${this._duplicateSkipped} (${finalStatus})`);
        } else {
            await this.db.deleteLeadsByJob(job.id);
            await this.db.updateJobStatus(job.id, 'cancelled');
            logger.info(`[JobProcessor] 🛑 Cancelled: ${job.id}`);
        }
    }
}
