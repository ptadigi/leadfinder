import logger from '../utils/logger';
import { SupabaseDB } from '../storage/supabase-db';
import { GoogleSheetsSyncService } from './google-sheets-sync';
import { WebhookSyncService } from './webhook-sync';
import { CrmSyncService } from './crm-sync';
import { ExportPreset } from '../storage/excel-exporter';

export class IntegrationRetryProcessor {
    private googleSheets: GoogleSheetsSyncService;
    private webhook = new WebhookSyncService();
    private crm = new CrmSyncService();
    private running = false;

    constructor(private db: SupabaseDB) {
        this.googleSheets = new GoogleSheetsSyncService(db);
    }

    async processDueRuns(limit = 10): Promise<void> {
        if (this.running) return;
        this.running = true;
        try {
            const runs = await this.db.getRetryableIntegrationRuns(limit);
            for (const run of runs) {
                await this.processRun(run);
            }
        } finally {
            this.running = false;
        }
    }

    private async processRun(run: any): Promise<void> {
        const integration = run.integrations;
        if (!integration?.id || !run.user_id) return;

        const claimed = await this.db.markIntegrationRunRunning(run.user_id, run.id);
        if (!claimed) return;

        const payload = run.payload_summary || {};
        const filters = payload.filters || {};
        const preset = (payload.preset || run.preset || 'full') as ExportPreset;

        // Legacy runs (created before payloadSummary carried filters) have no scope
        // recorded. Re-exporting would fan out to the whole account, so refuse
        // rather than silently mass-exporting leads the run never covered.
        const hasScope = Boolean(filters.jobId || filters.keyword || filters.hasPhone || filters.hasEmail);
        if (!hasScope) {
            await this.db.finishIntegrationRun(run.user_id, run.id, {
                status: 'failed',
                errorMessage: 'Không thể retry: lần chạy này không lưu phạm vi dữ liệu (job/filter). Vui lòng chạy sync lại từ giao diện.',
            });
            logger.warn(`[IntegrationRetry] Skipped run ${run.id}: missing scope in payload_summary`);
            return;
        }

        try {
            const freshIntegration = await this.db.getIntegrationForSync(run.user_id, integration.id);
            if (!freshIntegration) throw new Error('Kết nối không tồn tại hoặc đã bị xóa');

            const leads = await this.db.getLeadsForExport(run.user_id, {
                keyword: filters.keyword,
                jobId: filters.jobId,
                hasPhone: filters.hasPhone,
                hasEmail: filters.hasEmail,
                limit: 10000,
            });

            const result = freshIntegration.provider === 'google_sheets'
                ? await this.googleSheets.sync(run.user_id, freshIntegration, leads, preset)
                : freshIntegration.provider === 'crm'
                    ? await this.crm.sync(freshIntegration, leads, preset)
                    : await this.webhook.sync(freshIntegration, leads, preset);

            const syncResult = result as any;
            if (freshIntegration.provider === 'google_sheets' && (syncResult.folderId || syncResult.spreadsheetId)) {
                await this.db.upsertIntegration(run.user_id, {
                    id: freshIntegration.id,
                    provider: freshIntegration.provider,
                    name: freshIntegration.name,
                    status: 'active',
                    config: { ...freshIntegration.config, ...syncResult },
                });
            }

            await this.db.finishIntegrationRun(run.user_id, run.id, { status: 'completed', leadCount: leads.length });
            logger.info(`[IntegrationRetry] Completed run ${run.id} (${freshIntegration.provider})`);
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            await this.db.finishIntegrationRun(run.user_id, run.id, { status: 'failed', errorMessage: message });
            logger.warn(`[IntegrationRetry] Failed run ${run.id}: ${message}`);
        }
    }
}
