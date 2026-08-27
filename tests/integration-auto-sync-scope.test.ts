import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Regression: auto-sync runs MUST record the originating jobId so a later retry
 * re-exports only that job's leads instead of fanning out account-wide.
 */

const integration = {
  id: 'int-1',
  provider: 'webhook',
  name: 'Hook',
  config: { webhookUrl: 'https://hooks.example.com/x', defaultPreset: 'full' },
};

function makeFakeDb(overrides: Record<string, any> = {}) {
  return {
    getAutoSyncIntegrations: vi.fn(async () => [integration]),
    getLeadsForExport: vi.fn(async () => [{ id: 1, name: 'A' }]),
    upsertIntegration: vi.fn(async () => ({})),
    createIntegrationRun: vi.fn(async () => ({})),
    ...overrides,
  } as any;
}

async function loadService(syncImpl: () => Promise<any>) {
  vi.doMock('../src/services/webhook-sync', () => ({
    WebhookSyncService: class { sync = syncImpl; },
  }));
  vi.doMock('../src/services/google-sheets-sync', () => ({
    GoogleSheetsSyncService: class { constructor(_db: any) {} sync = vi.fn(); },
  }));
  vi.doMock('../src/services/crm-sync', () => ({
    CrmSyncService: class { sync = vi.fn(); },
  }));
  return import('../src/services/integration-auto-sync');
}

describe('IntegrationAutoSyncService job scoping', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  it('records jobId in payloadSummary on SUCCESS', async () => {
    const { IntegrationAutoSyncService } = await loadService(async () => ({ rowsSent: 1 }));
    const db = makeFakeDb();
    await new IntegrationAutoSyncService(db).syncJobCompleted('user-1', 'job-42');

    expect(db.createIntegrationRun).toHaveBeenCalledTimes(1);
    const [, run] = db.createIntegrationRun.mock.calls[0];
    expect(run.status).toBe('completed');
    expect(run.payloadSummary?.filters?.jobId).toBe('job-42');
  });

  it('records jobId in payloadSummary on FAILURE (so retry stays scoped)', async () => {
    const { IntegrationAutoSyncService } = await loadService(async () => { throw new Error('boom'); });
    const db = makeFakeDb();
    await new IntegrationAutoSyncService(db).syncJobCompleted('user-1', 'job-99');

    const [, run] = db.createIntegrationRun.mock.calls[0];
    expect(run.status).toBe('failed');
    expect(run.payloadSummary?.filters?.jobId).toBe('job-99');
  });

  it('fetches only the originating job leads', async () => {
    const { IntegrationAutoSyncService } = await loadService(async () => ({ rowsSent: 1 }));
    const db = makeFakeDb();
    await new IntegrationAutoSyncService(db).syncJobCompleted('user-1', 'job-7');

    expect(db.getLeadsForExport).toHaveBeenCalledWith('user-1', expect.objectContaining({ jobId: 'job-7' }));
  });
});

describe('IntegrationRetryProcessor scope guard', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  it('refuses to retry a legacy run with no recorded scope (no account-wide export)', async () => {
    vi.doMock('../src/services/webhook-sync', () => ({ WebhookSyncService: class { sync = vi.fn(); } }));
    vi.doMock('../src/services/google-sheets-sync', () => ({ GoogleSheetsSyncService: class { constructor(_db: any) {} sync = vi.fn(); } }));
    vi.doMock('../src/services/crm-sync', () => ({ CrmSyncService: class { sync = vi.fn(); } }));

    const { IntegrationRetryProcessor } = await import('../src/services/integration-retry-processor');
    const getLeadsForExport = vi.fn(async () => []);
    const finishIntegrationRun = vi.fn(async () => ({}));
    const db = {
      getRetryableIntegrationRuns: vi.fn(async () => [{
        id: 'run-1', user_id: 'user-1', preset: 'full',
        payload_summary: {}, // legacy: no filters
        integrations: { id: 'int-1', provider: 'webhook' },
      }]),
      markIntegrationRunRunning: vi.fn(async () => true),
      getIntegrationForSync: vi.fn(async () => integration),
      getLeadsForExport,
      finishIntegrationRun,
      upsertIntegration: vi.fn(async () => ({})),
    } as any;

    await new IntegrationRetryProcessor(db).processDueRuns(5);

    expect(getLeadsForExport).not.toHaveBeenCalled();
    expect(finishIntegrationRun).toHaveBeenCalledWith('user-1', 'run-1', expect.objectContaining({ status: 'failed' }));
  });

  it('retries a scoped run using its recorded jobId', async () => {
    vi.doMock('../src/services/webhook-sync', () => ({ WebhookSyncService: class { sync = vi.fn(async () => ({ rowsSent: 1 })); } }));
    vi.doMock('../src/services/google-sheets-sync', () => ({ GoogleSheetsSyncService: class { constructor(_db: any) {} sync = vi.fn(); } }));
    vi.doMock('../src/services/crm-sync', () => ({ CrmSyncService: class { sync = vi.fn(); } }));

    const { IntegrationRetryProcessor } = await import('../src/services/integration-retry-processor');
    const getLeadsForExport = vi.fn(async () => [{ id: 1 }]);
    const db = {
      getRetryableIntegrationRuns: vi.fn(async () => [{
        id: 'run-2', user_id: 'user-1', preset: 'full',
        payload_summary: { preset: 'full', filters: { jobId: 'job-42' } },
        integrations: { id: 'int-1', provider: 'webhook' },
      }]),
      markIntegrationRunRunning: vi.fn(async () => true),
      getIntegrationForSync: vi.fn(async () => integration),
      getLeadsForExport,
      finishIntegrationRun: vi.fn(async () => ({})),
      upsertIntegration: vi.fn(async () => ({})),
    } as any;

    await new IntegrationRetryProcessor(db).processDueRuns(5);

    expect(getLeadsForExport).toHaveBeenCalledWith('user-1', expect.objectContaining({ jobId: 'job-42' }));
  });
});
