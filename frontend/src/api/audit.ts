import { api } from './client';

export interface AuditLog {
  id: number;
  user_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  ip_address: string | null;
  user_agent: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export async function getAuditLogs(params: { action?: string; resourceType?: string; limit?: number } = {}): Promise<{ logs: AuditLog[] }> {
  const search = new URLSearchParams();
  if (params.action) search.set('action', params.action);
  if (params.resourceType) search.set('resourceType', params.resourceType);
  if (params.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  return api.get<{ logs: AuditLog[] }>(`/audit-logs${qs ? `?${qs}` : ''}`);
}
