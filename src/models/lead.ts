export type LeadQualityLabel = 'Hot Lead' | 'Good Lead' | 'Need Review' | 'Low Quality';
export type PhoneType = 'mobile' | 'landline' | 'hotline' | 'invalid' | 'missing';
export type QualityStatus = 'valid' | 'invalid' | 'missing' | 'suspicious';

export interface LeadQualityBreakdown {
    phone: number;
    industry: number;
    entity: number;
    contactability: number;
    activity: number;
    uniqueness: number;
}

export interface Lead {
    id?: number;
    google_place_id: string;
    name: string;
    phone: string | null;
    email: string | null;
    website: string | null;
    address: string | null;
    rating: number | null;
    review_count: number | null;
    category: string | null;
    thumbnail_url: string | null;
    latitude: number | null;
    longitude: number | null;
    opening_hours: string | null;
    search_keyword: string;
    search_location: string;
    job_id: string | null;
    user_id: string | null;
    synced_to_cloud: number;
    created_at: string;
    updated_at: string;
    quality_score?: number;
    quality_label?: LeadQualityLabel;
    phone_type?: PhoneType;
    phone_status?: QualityStatus;
    email_status?: QualityStatus;
    quality_reasons?: string[];
    quality_breakdown?: LeadQualityBreakdown;
}

export interface ScrapeJob {
    id: string;
    keyword: string;
    location: string;
    limit_count: number;
    concurrency: number;
    status: 'queued' | 'pending' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled' | 'interrupted';
    total_found: number;
    with_phone: number;
    with_email: number;
    error_message: string | null;
    started_at: string | null;
    completed_at: string | null;
    created_at: string;
    // Worker system fields
    worker_id: string | null;
    progress: number;
    leads_found: number;
    last_heartbeat: number | null;
    priority: number;
    claimed_at: string | null;
    user_id: string | null;
    required_worker_version?: string | null;
}

export interface ScrapeOptions {
    keyword: string;
    location: string;
    limit: number;
    extractEmails: boolean;
    headless: boolean;
    concurrency: number;
    jobId?: string;
}

export interface ProxyConfig {
    url: string;
    username?: string;
    password?: string;
}

