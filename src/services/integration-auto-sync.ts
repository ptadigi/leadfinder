import logger from '../utils/logger';
import { SupabaseDB } from '../storage/supabase-db';
import { GoogleSheetsSyncService } from './google-sheets-sync';
import { WebhookSyncService } from './webhook-sync';
import { CrmSyncService } from './crm-sync';
import { ExportPreset } from '../storage/excel-exporter';

export class IntegrationAutoSyncService {
    private googleSheets: GoogleSheetsSyncService;
    private webhook = new WebhookSyncService();
    private crm = new CrmSyncService();

    constructor(private db: SupabaseDB) {
        this.googleSheets = new GoogleSheetsSyncService(db);
    }

    async syncJobCompleted(userId: string | null | undefined, jobId: string): Promise<void> {
        if (!userId) return;
        const integrations = await this.db.getAutoSyncIntegrations(userId);
        if (integrations.length === 0) return;

        const leads = await this.db.getLeadsForExport(userId, { jobId, limit: 10000 });
        if (leads.length === 0) return;

        for (const integration of integrations) {
            const preset = (integration.config?.defaultPreset || 'full') as ExportPreset;
            try {
                const result = integration.provider === 'google_sheets'
                    ? await this.googleSheets.sync(userId, integration, leads, preset)
                    : integration.provider === 'crm'
                        ? await this.crm.sync(integration, leads, preset)
                        : await this.webhook.sync(integration, leads, preset);
                await this.db.upsertIntegration(userId, {
                    id: integration.id,
                    provider: integration.provider,
                    name: integration.name,
                    status: 'active',
                    config: { ...integration.config, ...result },
                });
                await this.db.createIntegrationRun(userId, {
                    integrationId: integration.id,
                    status: 'completed',
                    preset,
                    leadCount: leads.length,
                    // Scope any future retry to THIS job's leads only (never account-wide).
                    payloadSummary: { preset, filters: { jobId } },
                });
                logger.info(`[IntegrationAutoSync] Synced job ${jobId} to ${integration.provider}`);
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                await this.db.createIntegrationRun(userId, {
                    integrationId: integration.id,
                    status: 'failed',
                    preset,
                    leadCount: leads.length,
                    errorMessage: message,
                    // Critical: retry must re-export only this job's leads, not all user leads.
                    payloadSummary: { preset, filters: { jobId } },
                });
                logger.warn(`[IntegrationAutoSync] Failed job ${jobId}: ${message}`);
            }
        }
    }
}
