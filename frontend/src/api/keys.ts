import { api } from './client';
import type { ApiKey } from '../types/user';

export async function getApiKeys(): Promise<{ data: ApiKey[] }> {
  return api.get<{ data: ApiKey[] }>('/keys');
}

export async function createApiKey(name: string): Promise<{ data: { key: string; name: string; tier: string } }> {
  return api.post<{ data: { key: string; name: string; tier: string } }>('/keys', { name });
}

export async function deleteApiKey(id: number): Promise<{ success: boolean }> {
  return api.delete<{ success: boolean }>(`/keys/${id}`);
}
