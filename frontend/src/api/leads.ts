import { api } from './client';
import type { Lead } from '../types/lead';
import type { PaginatedResponse } from '../types/api';
import type { Key } from 'react';

export interface LeadsParams {
  page?: number;
  limit?: number;
  keyword?: string;
  search?: string;
  jobId?: string;
  hasPhone?: boolean;
  hasEmail?: boolean;
  qualityLabel?: string;
  phoneType?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export async function getLeads(params: LeadsParams = {}): Promise<PaginatedResponse<Lead>> {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.keyword) searchParams.set('keyword', params.keyword);
  if (params.search) searchParams.set('search', params.search);
  if (params.jobId) searchParams.set('jobId', params.jobId);
  if (params.hasPhone) searchParams.set('hasPhone', 'true');
  if (params.hasEmail) searchParams.set('hasEmail', 'true');
  if (params.qualityLabel) searchParams.set('qualityLabel', params.qualityLabel);
  if (params.phoneType) searchParams.set('phoneType', params.phoneType);
  if (params.sortBy) searchParams.set('sortBy', params.sortBy);
  if (params.sortOrder) searchParams.set('sortOrder', params.sortOrder);
  const qs = searchParams.toString();
  return api.get<PaginatedResponse<Lead>>(`/leads${qs ? `?${qs}` : ''}`);
}

export async function exportLeads(params: LeadsParams & { preset?: 'full' | 'call' | 'zalo' | 'crm' | 'review' } = {}): Promise<Blob> {
  const searchParams = new URLSearchParams();
  if (params.keyword) searchParams.set('keyword', params.keyword);
  if (params.search) searchParams.set('search', params.search);
  if (params.jobId) searchParams.set('jobId', params.jobId);
  if (params.hasPhone) searchParams.set('hasPhone', 'true');
  if (params.hasEmail) searchParams.set('hasEmail', 'true');
  if (params.qualityLabel) searchParams.set('qualityLabel', params.qualityLabel);
  if (params.phoneType) searchParams.set('phoneType', params.phoneType);
  if (params.preset) searchParams.set('preset', params.preset);
  const qs = searchParams.toString();
  return api.get<Blob>(`/export${qs ? `?${qs}` : ''}`);
}

export async function exportSelectedLeads(ids: Key[]): Promise<Blob> {
  return api.post<Blob>('/export-selected', { ids });
}
