import logger from '../utils/logger';
import { SupabaseDB } from '../storage/supabase-db';

export class DataCleaningProcessor {
    private running = false;

    constructor(private db: SupabaseDB, private workerId: string) {}

    async processOne(): Promise<void> {
        if (this.running) return;
        this.running = true;
        try {
            const task = await this.db.claimNextDataCleaningTask(this.workerId);
            if (!task) return;
            await this.processTask(task);
        } finally {
            this.running = false;
        }
    }

    private async processTask(task: any): Promise<void> {
        if (!task.user_id || !task.job_id) {
            await this.db.finishDataCleaningTask(task.id, 'skipped', { reason: 'missing_user_or_job' });
            return;
        }

        try {
            const normalized = await this.db.normalizeLeadsByJob(task.user_id, task.job_id);
            const merged = await this.db.autoMergeDuplicatesByJob(task.user_id, task.job_id);
            const summary = { ...normalized, duplicateGroups: merged.groups, duplicatesMerged: merged.merged };
            await this.db.finishDataCleaningTask(task.id, 'completed', summary);
            await this.db.addAuditLog({ userId: task.user_id, action: 'data_cleaning.completed', resourceType: 'scrape_job', resourceId: task.job_id, metadata: summary });
            logger.info(`[DataCleaning] Completed job ${task.job_id}: ${JSON.stringify(summary)}`);
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            await this.db.finishDataCleaningTask(task.id, 'failed', {}, message);
            logger.warn(`[DataCleaning] Failed task ${task.id}: ${message}`);
        }
    }
}
