import { Router } from 'express';
import { randomBytes } from 'crypto';
import { db, requireAuth, safeError, sanitizeInput } from '../shared';
import { config } from '../../config';
import { GoogleSheetsSyncService } from '../../services/google-sheets-sync';
import { WebhookSyncService } from '../../services/webhook-sync';
import { CrmSyncService } from '../../services/crm-sync';
import { assertSafeOutboundUrl } from '../../utils/url-security';

const router = Router();
const providers = new Set(['google_sheets', 'webhook', 'crm']);
const presets = new Set(['full', 'call', 'zalo', 'crm', 'review']);
const googleScopes = [
    'openid',
    'email',
    'profile',
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/spreadsheets',
];
const oauthStates = new Map<string, { userId: string; expiresAt: number }>();
const googleSheetsSync = new GoogleSheetsSyncService(db);
const webhookSync = new WebhookSyncService();
const crmSync = new CrmSyncService();

function getGoogleAuthBaseUrl(): string {
    return 'https://accounts.google.com/o/oauth2/v2/auth';
}

function assertGoogleConfigured(): string | null {
    if (!config.google.clientId || !config.google.clientSecret) {
        return 'Google OAuth chua duoc cau hinh. Can GOOGLE_CLIENT_ID va GOOGLE_CLIENT_SECRET trong .env';
    }
    return null;
}

function cleanExpiredStates(): void {
    const now = Date.now();
    for (const [state, value] of oauthStates.entries()) {
        if (value.expiresAt < now) oauthStates.delete(state);
    }
}

function cleanConfig(config: any): Record<string, unknown> {
    if (!config || typeof config !== 'object') return {};
    return {
        spreadsheetUrl: typeof config.spreadsheetUrl === 'string' ? sanitizeInput(config.spreadsheetUrl, 500) : '',
        sheetName: typeof config.sheetName === 'string' ? sanitizeInput(config.sheetName, 100) : '',
        folderId: typeof config.folderId === 'string' ? sanitizeInput(config.folderId, 300) : '',
        folderName: typeof config.folderName === 'string' ? sanitizeInput(config.folderName, 200) : '',
        webhookUrl: typeof config.webhookUrl === 'string' ? sanitizeInput(config.webhookUrl, 500) : '',
        mode: typeof config.mode === 'string' ? sanitizeInput(config.mode, 50) : 'manual',
        crmProvider: typeof config.crmProvider === 'string' ? sanitizeInput(config.crmProvider, 50) : '',
        target: typeof config.target === 'string' ? sanitizeInput(config.target, 50) : 'customers',
        baseUrl: typeof config.baseUrl === 'string' ? sanitizeInput(config.baseUrl, 500) : '',
        apiBaseUrl: typeof config.apiBaseUrl === 'string' ? sanitizeInput(config.apiBaseUrl, 500) : '',
        apiKey: typeof config.apiKey === 'string' ? sanitizeInput(config.apiKey, 500) : '',
        clientId: typeof config.clientId === 'string' ? sanitizeInput(config.clientId, 200) : '',
        clientSecret: typeof config.clientSecret === 'string' ? sanitizeInput(config.clientSecret, 500) : '',
    };
}

async function validateOutboundConfig(provider: string, config: Record<string, unknown>): Promise<void> {
    const urlFields = provider === 'webhook' ? ['webhookUrl'] : provider === 'crm' ? ['baseUrl', 'apiBaseUrl'] : [];
    for (const field of urlFields) {
        const value = config[field];
        if (typeof value === 'string' && value.trim()) {
            const safe = await assertSafeOutboundUrl(value);
            config[field] = safe.toString();
        }
    }
}

router.get('/integrations/google/auth-url', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const configError = assertGoogleConfigured();
        if (configError) return res.status(400).json({ error: configError });

        cleanExpiredStates();
        const state = randomBytes(24).toString('base64url');
        oauthStates.set(state, { userId, expiresAt: Date.now() + 10 * 60 * 1000 });
        const params = new URLSearchParams({
            client_id: config.google.clientId,
            redirect_uri: config.google.redirectUri,
            response_type: 'code',
            scope: googleScopes.join(' '),
            access_type: 'offline',
            prompt: 'consent',
            state,
        });
        res.json({ url: `${getGoogleAuthBaseUrl()}?${params.toString()}` });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

router.get('/integrations/google/callback', async (req, res) => {
    try {
        const code = String(req.query.code || '');
        const state = String(req.query.state || '');
        const stored = oauthStates.get(state);
        oauthStates.delete(state);
        if (!code || !stored || stored.expiresAt < Date.now()) {
            return res.status(400).send('Google OAuth state khong hop le hoac da het han.');
        }
        const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                code,
                client_id: config.google.clientId,
                client_secret: config.google.clientSecret,
                redirect_uri: config.google.redirectUri,
                grant_type: 'authorization_code',
            }),
        });
        if (!tokenResponse.ok) {
            const body = await tokenResponse.text();
            return res.status(400).send(`Google token exchange failed: ${body}`);
        }
        const tokenData: any = await tokenResponse.json();
        const profileResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        const profile: any = profileResponse.ok ? await profileResponse.json() : {};
        await db.upsertGoogleAccount(stored.userId, {
            providerUserId: profile.id,
            email: profile.email,
            name: profile.name,
            avatarUrl: profile.picture,
            accessToken: tokenData.access_token,
            refreshToken: tokenData.refresh_token,
            expiresAt: tokenData.expires_in ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString() : null,
            scopes: typeof tokenData.scope === 'string' ? tokenData.scope.split(' ') : googleScopes,
        });
        res.send(`<!doctype html><html><body><script>window.opener&&window.opener.postMessage({type:'leadfinder_google_connected'}, window.location.origin);window.close();</script><p>Google connected. You can close this window.</p></body></html>`);
    } catch (error) {
        res.status(500).send(safeError(error));
    }
});

router.get('/integrations/google/status', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const account = await db.getGoogleAccount(userId);
        res.json({ connected: account?.status === 'connected', account });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

router.delete('/integrations/google', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const ok = await db.disconnectGoogleAccount(userId);
        await db.addAuditLog({ userId, action: 'google.disconnect', resourceType: 'integration_account', resourceId: 'google', ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata: { ok } });
        res.json({ ok });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

router.get('/integrations/google/folders', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const folders = await googleSheetsSync.listFolders(userId, String(req.query.q || ''));
        res.json({ folders });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

router.post('/integrations/google/folders', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const name = sanitizeInput(req.body.name || 'LeadFinder Exports', 120);
        const folder = await googleSheetsSync.createFolder(userId, name);
        await db.addAuditLog({ userId, action: 'google.folder.create', resourceType: 'google_drive_folder', resourceId: folder?.id || null, ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata: { name } });
        res.json({ folder });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

router.get('/integrations', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const [integrations, runs] = await Promise.all([
            db.getIntegrations(userId),
            db.getIntegrationRuns(userId),
        ]);
        res.json({ integrations, runs });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

router.post('/integrations', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const provider = sanitizeInput(req.body.provider, 50);
        if (!providers.has(provider)) return res.status(400).json({ error: 'Provider khong hop le' });

        const cleanedConfig = cleanConfig(req.body.config);
        await validateOutboundConfig(provider, cleanedConfig);
        const integration = await db.upsertIntegration(userId, {
            id: req.body.id,
            provider,
            name: sanitizeInput(req.body.name || provider, 120),
            status: sanitizeInput(req.body.status || 'draft', 20),
            config: cleanedConfig,
        });
        if (!integration) return res.status(500).json({ error: 'Khong luu duoc integration' });
        await db.addAuditLog({ userId, action: req.body.id ? 'integration.update' : 'integration.create', resourceType: 'integration', resourceId: integration.id, ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata: { provider, status: integration.status, configKeys: Object.keys(cleanedConfig) } });
        res.json({ integration });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

router.delete('/integrations/:id', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const existing = await db.getIntegration(userId, req.params.id);
        const ok = await db.deleteIntegration(userId, req.params.id);
        await db.addAuditLog({ userId, action: 'integration.delete', resourceType: 'integration', resourceId: req.params.id, ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata: { provider: existing?.provider, ok } });
        res.json({ ok });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

router.post('/integrations/:id/test', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const integration = await db.getIntegrationForSync(userId, req.params.id);
        if (!integration) return res.status(404).json({ error: 'Kết nối không tồn tại' });
        let result = { ok: true, message: 'Kết nối hợp lệ' };
        if (integration.provider === 'crm') result = await crmSync.testConnection(integration);
        if (integration.provider === 'webhook') result = await webhookSync.testConnection(integration);
        if (integration.provider === 'google_sheets') {
            const account = await db.getGoogleAccount(userId);
            result = account?.status === 'connected'
                ? { ok: true, message: 'Google đã kết nối' }
                : { ok: false, message: 'Google chưa kết nối' };
        }
        await db.addAuditLog({ userId, action: 'integration.test', resourceType: 'integration', resourceId: integration.id, ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata: { provider: integration.provider, ok: result.ok } });
        res.json(result);
    } catch (error) {
        const userId = await requireAuth(req, res).catch(() => null);
        if (userId) await db.addAuditLog({ userId, action: 'integration.test_failed', resourceType: 'integration', resourceId: req.params.id, ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata: { error: error instanceof Error ? error.message : safeError(error) } });
        res.status(400).json({ error: error instanceof Error ? error.message : safeError(error) });
    }
});

router.post('/integrations/runs/:runId/retry', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const run = await db.retryIntegrationRun(userId, req.params.runId);
        if (!run) return res.status(404).json({ error: 'Run không tồn tại' });
        await db.addAuditLog({ userId, action: 'integration.run.retry', resourceType: 'integration_run', resourceId: req.params.runId, ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata: { integrationId: run.integration_id } });
        res.json({ run, message: 'Run đã được đưa vào hàng đợi retry' });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

router.post('/integrations/:id/sync', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const integration = await db.getIntegrationForSync(userId, req.params.id);
        if (!integration) return res.status(404).json({ error: 'Kết nối không tồn tại' });

        const preset = presets.has(req.body.preset) ? req.body.preset : 'full';
        const leads = await db.getLeadsForExport(userId, {
            keyword: req.body.keyword,
            jobId: req.body.jobId,
            search: req.body.search,
            hasPhone: req.body.hasPhone,
            hasEmail: req.body.hasEmail,
            qualityLabel: req.body.qualityLabel,
            phoneType: req.body.phoneType,
            limit: 10000,
        });

        let dryRun = true;
        let syncResult: any | null = null;
        let errorMessage: string | null = null;
        let completed = false;

        if (integration.provider === 'google_sheets') {
            try {
                syncResult = await googleSheetsSync.sync(userId, integration, leads, preset);
                dryRun = false;
                completed = true;
                if (syncResult.folderId || syncResult.spreadsheetId) {
                    await db.upsertIntegration(userId, {
                        id: integration.id,
                        provider: integration.provider,
                        name: integration.name,
                        status: 'active',
                        config: { ...integration.config, ...syncResult },
                    });
                }
            } catch (error) {
                errorMessage = error instanceof Error ? error.message : String(error);
            }
        } else if (integration.provider === 'crm') {
            try {
                syncResult = await crmSync.sync(integration, leads, preset);
                dryRun = false;
                completed = true;
            } catch (error) {
                errorMessage = error instanceof Error ? error.message : String(error);
            }
        } else if (integration.provider === 'webhook') {
            try {
                syncResult = await webhookSync.sync(integration, leads, preset);
                dryRun = false;
                completed = true;
            } catch (error) {
                errorMessage = error instanceof Error ? error.message : String(error);
            }
        } else {
            errorMessage = 'Integration chua duoc cau hinh day du.';
        }

        const run = await db.createIntegrationRun(userId, {
            integrationId: integration.id,
            status: completed ? 'completed' : 'failed',
            preset,
            leadCount: leads.length,
            errorMessage,
            payloadSummary: { preset, filters: { keyword: req.body.keyword, jobId: req.body.jobId, hasPhone: req.body.hasPhone, hasEmail: req.body.hasEmail } },
        });

        await db.addAuditLog({ userId, action: completed ? 'integration.sync' : 'integration.sync_failed', resourceType: 'integration', resourceId: integration.id, ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata: { provider: integration.provider, preset, leadCount: leads.length, runId: run?.id, error: errorMessage || undefined } });

        res.json({ run, leadCount: leads.length, dryRun, syncResult });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

export default router;
