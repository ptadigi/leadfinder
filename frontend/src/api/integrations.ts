import { api } from './client';
import type { LeadsParams } from './leads';

export type IntegrationProvider = 'google_sheets' | 'webhook' | 'crm';
export type IntegrationStatus = 'draft' | 'active' | 'paused' | 'error';
export type ExportPreset = 'full' | 'call' | 'zalo' | 'crm' | 'review';

export interface IntegrationConfig {
  spreadsheetUrl?: string;
  spreadsheetId?: string;
  sheetName?: string;
  folderId?: string;
  folderName?: string;
  rowsWritten?: number;
  webhookUrl?: string;
  crmProvider?: 'getfly' | 'misa_amis' | '';
  target?: string;
  baseUrl?: string;
  apiBaseUrl?: string;
  apiKey?: string;
  clientId?: string;
  clientSecret?: string;
  mode?: string;
}

export interface Integration {
  id: string;
  user_id: string;
  provider: IntegrationProvider;
  name: string;
  status: IntegrationStatus;
  config: IntegrationConfig;
  last_sync_at?: string | null;
  last_error?: string | null;
  created_at: string;
  updated_at: string;
}

export interface GoogleAccount {
  id: string;
  provider_email?: string | null;
  provider_name?: string | null;
  avatar_url?: string | null;
  expires_at?: string | null;
  scopes?: string[];
  status: 'connected' | 'revoked' | 'error';
}

export interface IntegrationRun {
  id: string;
  integration_id: string;
  user_id: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'retrying';
  preset: ExportPreset;
  lead_count: number;
  error_message?: string | null;
  attempt_count?: number;
  max_attempts?: number;
  next_retry_at?: string | null;
  created_at: string;
}

export async function getIntegrations(): Promise<{ integrations: Integration[]; runs: IntegrationRun[] }> {
  return api.get('/integrations');
}

export async function saveIntegration(input: Partial<Integration> & { provider: IntegrationProvider; name: string; config?: IntegrationConfig }) {
  return api.post<{ integration: Integration }>('/integrations', input);
}

export async function deleteIntegration(id: string) {
  return api.delete<{ ok: boolean }>(`/integrations/${id}`);
}

export async function syncIntegration(id: string, params: LeadsParams & { preset?: ExportPreset } = {}) {
  return api.post<{ run: IntegrationRun; leadCount: number; dryRun: boolean; syncResult?: IntegrationConfig | null }>(`/integrations/${id}/sync`, params);
}

export async function retryIntegrationRun(runId: string): Promise<{ run: IntegrationRun; message: string }> {
  return api.post<{ run: IntegrationRun; message: string }>(`/integrations/runs/${runId}/retry`);
}

export async function testIntegration(id: string): Promise<{ ok: boolean; message: string }> {
  return api.post(`/integrations/${id}/test`);
}

export async function getGoogleStatus(): Promise<{ connected: boolean; account: GoogleAccount | null }> {
  return api.get('/integrations/google/status');
}

export async function getGoogleAuthUrl(): Promise<{ url: string }> {
  return api.get('/integrations/google/auth-url');
}

export async function disconnectGoogle(): Promise<{ ok: boolean }> {
  return api.delete('/integrations/google');
}

export async function listGoogleFolders(q = ''): Promise<{ folders: Array<{ id: string; name: string }> }> {
  const qs = q ? `?q=${encodeURIComponent(q)}` : '';
  return api.get(`/integrations/google/folders${qs}`);
}

export async function createGoogleFolder(name = 'LeadFinder Exports'): Promise<{ folder: { id: string; name: string } }> {
  return api.post('/integrations/google/folders', { name });
}
