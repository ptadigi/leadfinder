/**
 * Shared type definitions for Lead Hunter platform.
 * Used by supabase-db.ts and API routes to ensure type safety.
 */

export interface Profile {
    id: string;
    name: string;
    email: string;
    tier: 'free' | 'pro' | 'business' | 'admin';
    avatar_url?: string;
    created_at: string;
}

export interface ApiKey {
    id: number;
    user_id: string | null;
    key: string;
    name: string;
    tier: string;
    is_active: boolean;
    max_concurrent: number;
    daily_limit: number;
    requests_today: number;
    last_reset: string;
    created_at: string;
}
export interface AuthUser {
    id: string;
    email?: string;
    [key: string]: unknown; // Supabase auth user has many optional fields
}

export interface Order {
    id: string;
    user_id: string;
    plan: string;
    amount: number;
    invoice_number: string;
    status: 'pending' | 'paid' | 'failed' | 'cancelled';
    sepay_order_id?: string;
    payment_method?: string;
    paid_at?: string;
    created_at: string;
}

export interface RevenueOverview {
    totalRevenue: number;
    monthlyRevenue: number;
    totalOrders: number;
    monthlyOrders: number;
    avgOrderValue: number;
    growthPercent: number;
}

export interface MonthlyRevenue {
    month: string;
    revenue: number;
    orders: number;
}

export interface JobStatusUpdate {
    status: string;
    started_at?: string;
    completed_at?: string;
    total_found?: number;
    with_phone?: number;
    with_email?: number;
    error_message?: string | null;
    progress?: number;
    worker_id?: string | null;
    claimed_at?: string | null;
    last_heartbeat?: number | null;
    leads_found?: number;
}
