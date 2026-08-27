import { api } from './client';
import type { ScrapeJob } from '../types/job';
import type { Lead } from '../types/lead';

export async function getJobs(limit = 50): Promise<{ data: ScrapeJob[] }> {
  return api.get<{ data: ScrapeJob[] }>(`/jobs?limit=${limit}`);
}

export interface WorkerHeartbeat {
  worker_id: string;
  version: string;
  status: string;
  active_jobs: number;
  max_concurrent: number;
  browser_slots: number;
  has_available_slot: boolean;
  last_seen_at: string;
}

export interface QueueStatus {
  queue: { queued: number; running: number; paused: number; stale: number };
  workers: { online: number; ids: string[]; expectedVersion: string; rows?: WorkerHeartbeat[] };
  tasks: { pending: number; running: number; failed: number; skipped: number; expiredLeases: number };
  recentActiveJobs: ScrapeJob[];
}

export async function getQueueStatus(): Promise<QueueStatus> {
  return api.get<QueueStatus>('/jobs/status/queue');
}

export interface JobCoverageTask {
  id: string;
  job_id: string;
  keyword: string;
  location: string;
  normalized_location: string;
  source: string;
  priority: number;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  raw_count: number;
  unique_count: number;
  duplicate_count: number;
  with_phone: number;
  with_email: number;
  error_message?: string | null;
  created_at: string;
}

export interface JobCoverageEvent {
  id: number;
  job_id: string;
  search_task_id?: string | null;
  event_type: string;
  message?: string | null;
  data?: Record<string, unknown>;
  created_at: string;
}

export interface CoverageBreakdownRow {
  name: string;
  total: number;
  completed: number;
  raw_count: number;
  unique_count: number;
  duplicate_count: number;
  with_phone: number;
  with_email: number;
  duplicate_rate: number;
  phone_rate: number;
}

export interface JobCoverageReport {
  byKeyword: CoverageBreakdownRow[];
  byLocation: CoverageBreakdownRow[];
  bestKeyword?: CoverageBreakdownRow | null;
  bestLocation?: CoverageBreakdownRow | null;
  lowYieldTasks: number;
  duplicateRate: number;
  targetGap: number;
  insights: string[];
}

export interface JobCoverage {
  tasks: JobCoverageTask[];
  events: JobCoverageEvent[];
  summary: Record<string, number>;
  report?: JobCoverageReport;
}

export interface DataCleaningTask {
  id: string;
  job_id: string;
  task_type: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  attempt_count: number;
  max_attempts: number;
  error_message?: string | null;
  result_summary?: Record<string, any>;
  created_at: string;
  completed_at?: string | null;
}

export async function getJob(id: string): Promise<{ job: ScrapeJob; leads: Lead[]; coverage?: JobCoverage; cleaning?: DataCleaningTask[] }> {
  return api.get<{ job: ScrapeJob; leads: Lead[]; coverage?: JobCoverage; cleaning?: DataCleaningTask[] }>(`/jobs/${id}`);
}

export async function pauseJob(id: string): Promise<{ status: string }> {
  return api.put<{ status: string }>(`/jobs/${id}/pause`);
}

export async function resumeJob(id: string): Promise<{ status: string }> {
  return api.put<{ status: string }>(`/jobs/${id}/resume`);
}

export async function stopJob(id: string): Promise<{ status: string }> {
  return api.put<{ status: string }>(`/jobs/${id}/stop`);
}

export async function retryJob(id: string): Promise<{ status: string; jobId: string; resetTasks: number; message: string }> {
  return api.put<{ status: string; jobId: string; resetTasks: number; message: string }>(`/jobs/${id}/retry`);
}

export async function retryCoverageTask(jobId: string, taskId: string): Promise<{ success: boolean; message: string }> {
  return api.put<{ success: boolean; message: string }>(`/jobs/${jobId}/tasks/${taskId}/retry`);
}

export async function skipCoverageTask(jobId: string, taskId: string): Promise<{ success: boolean; message: string }> {
  return api.put<{ success: boolean; message: string }>(`/jobs/${jobId}/tasks/${taskId}/skip`);
}

export async function retryFailedCoverageTasks(jobId: string): Promise<{ success: boolean; retried: number; message: string }> {
  return api.put<{ success: boolean; retried: number; message: string }>(`/jobs/${jobId}/tasks/retry-failed`);
}

export async function deleteJob(id: string): Promise<{ success: boolean }> {
  return api.delete<{ success: boolean }>(`/jobs/${id}`);
}
