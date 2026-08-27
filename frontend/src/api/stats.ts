import { api } from './client';
import type { DashboardStats } from '../types/stats';
import type { AnalyticsPayload } from '../types/analytics';

export async function getStats(): Promise<DashboardStats> {
  return api.get<DashboardStats>('/stats');
}

export async function getPublicStats(): Promise<{ total_leads: number; completed_jobs: number }> {
  return api.get('/public-stats');
}

export async function getAnalyticsOverview(range: '7d' | '30d' | '90d' = '30d'): Promise<AnalyticsPayload> {
  return api.get(`/analytics/overview?range=${range}`);
}
