export type JobStatus = 'queued' | 'pending' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled' | 'interrupted';

export interface ScrapeJob {
  id: string;
  keyword: string;
  location: string;
  limit_count: number;
  concurrency: number;
  status: JobStatus;
  total_found: number;
  with_phone: number;
  with_email: number;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  worker_id: string | null;
  progress: number;
  leads_found: number;
  user_id: string | null;
  coverage_summary?: Record<string, number> | null;
}
