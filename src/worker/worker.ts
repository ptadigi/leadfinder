import 'dotenv/config';
import { SupabaseDB } from '../storage/supabase-db';
import { BrowserPool } from './browser-pool';
import { JobProcessor } from './job-processor';
import { ScrapeJob } from '../models/lead';
import logger from '../utils/logger';
import { randomUUID } from 'crypto';
import { IntegrationRetryProcessor } from '../services/integration-retry-processor';
import { DataCleaningProcessor } from '../services/data-cleaning-processor';

/**
 * Lead Hunter Worker Process
 * 
 * Chạy riêng biệt khỏi API Server.
 * Poll Supabase → claim pending jobs → scrape bằng Browser Pool.
 * 
 * Usage: npx ts-node src/worker/worker.ts
 * Config qua .env:
 *   MAX_BROWSERS=3
 *   MAX_TABS_PER_BROWSER=8
 *   POLL_INTERVAL=3000
 *   MAX_CONCURRENT_JOBS=5
 */

const WORKER_CODE_VERSION = process.env.WORKER_CODE_VERSION || 'coverage-v1';
const WORKER_ID = process.env.WORKER_ID || `worker-${WORKER_CODE_VERSION}-${randomUUID().substring(0, 8)}`;
const POLL_INTERVAL = parseInt(process.env.POLL_INTERVAL || '3000');
const MAX_CONCURRENT = parseInt(process.env.MAX_CONCURRENT_JOBS || '5');
const HEARTBEAT_INTERVAL = 10000;
const STALE_TIMEOUT = 60000;
const CLEANUP_INTERVAL = 300000; // 5 min

class WorkerProcess {
    private db: SupabaseDB;
    private pool: BrowserPool;
    private integrationRetry: IntegrationRetryProcessor;
    private dataCleaning: DataCleaningProcessor;
    private activeJobs = new Map<string, JobProcessor>();
    private running = false;
    private pollTimer: ReturnType<typeof setInterval> | null = null;
    private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
    private cleanupTimer: ReturnType<typeof setInterval> | null = null;

    constructor() {
        this.db = new SupabaseDB();
        this.pool = new BrowserPool();
        this.integrationRetry = new IntegrationRetryProcessor(this.db);
        this.dataCleaning = new DataCleaningProcessor(this.db, WORKER_ID);
    }

    async start(): Promise<void> {
        this.running = true;
        logger.info(`\n========================================`);
        logger.info(`🔧 Lead Hunter Worker: ${WORKER_ID}`);
        logger.info(`   Code version: ${WORKER_CODE_VERSION}`);
        logger.info(`   Max concurrent: ${MAX_CONCURRENT}`);
        logger.info(`   Browser pool: ${this.pool.capacity} slots`);
        logger.info(`   Poll interval: ${POLL_INTERVAL}ms`);
        logger.info(`   Database: Supabase (cloud)`);
        logger.info(`========================================\n`);

        // Recover stale jobs từ workers chết trước đó
        await this.db.recoverStaleJobs(STALE_TIMEOUT);

        await this.sendWorkerHeartbeat();

        // Start poll loop
        this.pollTimer = setInterval(() => this.pollJobs(), POLL_INTERVAL);

        // Heartbeat: cập nhật last_heartbeat cho active jobs và worker registry
        this.heartbeatTimer = setInterval(() => this.sendHeartbeats(), HEARTBEAT_INTERVAL);

        // Cleanup idle browsers
        this.cleanupTimer = setInterval(() => this.pool.cleanupIdle(), CLEANUP_INTERVAL);

        // Poll ngay lần đầu
        await this.pollJobs();

        // Graceful shutdown
        process.on('SIGINT', () => this.shutdown());
        process.on('SIGTERM', () => this.shutdown());
    }

    private async pollJobs(): Promise<void> {
        if (!this.running) return;

        try {
            await this.integrationRetry.processDueRuns(5);
            await this.dataCleaning.processOne();

            const currentActive = this.activeJobs.size;
            if (currentActive >= MAX_CONCURRENT) return;
            if (!this.pool.hasAvailableSlot) return;

            const job = await this.db.claimNextJob(WORKER_ID);
            if (!job) return;
            if (!job.id || !job.keyword || !job.location || !job.limit_count) {
                logger.error(`[Worker] Ignored invalid claimed job payload: ${JSON.stringify(job)}`);
                return;
            }

            logger.info(`[Worker] 📋 Claimed job: ${job.id} — "${job.keyword}" @ "${job.location}" (priority: ${job.priority})`);
            this.processJob(job);
        } catch (error) {
            logger.error(`[Worker] Poll error: ${error}`);
        }
    }

    private async processJob(job: ScrapeJob): Promise<void> {
        const processor = new JobProcessor(job, this.db, this.pool, WORKER_ID);
        this.activeJobs.set(job.id, processor);

        try {
            await processor.execute();
            const latestStatus = await this.db.getJobStatus(job.id);
            logger.info(`[Worker] Job processor finished: ${job.id} — status=${latestStatus || 'unknown'}, leads=${processor.leadsFound}`);
        } catch (error) {
            logger.error(`[Worker] ❌ Job failed: ${job.id} — ${error}`);
        } finally {
            this.activeJobs.delete(job.id);
        }
    }

    private async sendWorkerHeartbeat(status: 'online' | 'shutting_down' | 'offline' = 'online'): Promise<void> {
        await this.db.upsertWorkerHeartbeat({
            workerId: WORKER_ID,
            version: WORKER_CODE_VERSION,
            status,
            activeJobs: this.activeJobs.size,
            maxConcurrent: MAX_CONCURRENT,
            browserSlots: this.pool.capacity,
            hasAvailableSlot: this.pool.hasAvailableSlot,
            metadata: { pollInterval: POLL_INTERVAL },
        });
    }

    private async sendHeartbeats(): Promise<void> {
        await this.sendWorkerHeartbeat();
        for (const [jobId, processor] of this.activeJobs) {
            try {
                await this.db.updateHeartbeat(jobId);
            } catch (e) {
                logger.error(`[Worker] Heartbeat error for ${jobId}: ${e}`);
            }

            const status = await this.db.getJobStatus(jobId);
            if (status === 'paused') {
                processor.pause();
            } else if (status === 'cancelled') {
                processor.abort();
            } else if (status === 'running' && processor.isPaused) {
                processor.resume();
            }
        }
    }

    async shutdown(): Promise<void> {
        logger.info('\n[Worker] 🛑 Shutting down...');
        this.running = false;

        if (this.pollTimer) clearInterval(this.pollTimer);
        if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
        if (this.cleanupTimer) clearInterval(this.cleanupTimer);

        await this.sendWorkerHeartbeat('shutting_down');

        for (const [jobId, processor] of this.activeJobs) {
            logger.info(`[Worker] Stopping job: ${jobId}`);
            processor.abort();
        }

        const deadline = Date.now() + 10000;
        while (this.activeJobs.size > 0 && Date.now() < deadline) {
            await new Promise(r => setTimeout(r, 500));
        }

        for (const jobId of this.activeJobs.keys()) {
            await this.db.updateJobStatus(jobId, 'queued');
        }

        await this.sendWorkerHeartbeat('offline');
        await this.pool.shutdown();
        this.db.close();
        logger.info('[Worker] 👋 Goodbye');
        // BUG #25 FIX: Đợi logger flush xong rồi mới exit
        setTimeout(() => process.exit(0), 1000);
    }
}

// ===== Entry Point =====
const worker = new WorkerProcess();
worker.start().catch(err => {
    logger.error(`[Worker] Fatal: ${err}`);
    process.exit(1);
});
