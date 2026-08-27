import { api } from './client';
import type { UserProfile } from '../types/user';
import type { Plans } from '../types/plan';
import type { AdminAnalyticsPayload } from '../types/analytics';

export async function getAdminStats(): Promise<{
  users: number;
  leads: number;
  jobs: number;
  tierBreakdown: Record<string, number>;
  jobsByStatus: Record<string, number>;
}> {
  return api.get('/admin/stats');
}

export async function getAdminUsers(): Promise<{ data: UserProfile[] }> {
  return api.get('/admin/users');
}

export async function updateUserTier(userId: string, tier: string): Promise<{ success: boolean }> {
  return api.put(`/admin/users/${userId}/tier`, { tier });
}

export async function getAdminKeys(): Promise<{ data: unknown[] }> {
  return api.get('/admin/keys');
}

export async function getAdminAnalytics(range: '7d' | '30d' | '90d' = '30d'): Promise<AdminAnalyticsPayload> {
  return api.get(`/admin/analytics?range=${range}`);
}

export async function getAdminRevenue(): Promise<{
  overview: {
    totalRevenue: number;
    monthlyRevenue: number;
    totalOrders: number;
    monthlyOrders: number;
    growthPercent: number;
  };
  revenueByPlan: Record<string, { total: number; count: number }>;
  revenueByMonth: Array<{ month: string; revenue: number; orders: number }>;
  recentOrders: unknown[];
}> {
  return api.get('/admin/revenue');
}

export async function getAdminPlans(): Promise<Plans> {
  return api.get('/admin/plans');
}

export async function updateAdminPlans(plans: Plans): Promise<{ success: boolean }> {
  return api.put('/admin/plans', plans);
}

export async function getSePayConfig(): Promise<{
  sepay_merchant_id: string;
  sepay_secret_key: string;
  sepay_env: string;
  has_secret: boolean;
  has_ipn_secret: boolean;
}> {
  return api.get('/admin/sepay-config');
}

export async function updateSePayConfig(config: {
  sepay_merchant_id: string;
  sepay_secret_key: string;
  sepay_ipn_secret?: string;
  sepay_env: string;
}): Promise<{ success: boolean }> {
  return api.put('/admin/sepay-config', config);
}

export async function getPaymentHistory(page = 1, limit = 10): Promise<{
  data: unknown[];
  total: number;
  page: number;
  limit: number;
}> {
  return api.get(`/payment/history?page=${page}&limit=${limit}`);
}
