import { api } from './client';

interface ScrapeResponse {
  status: string;
  jobId: string;
  keyword: string;
  location: string;
  tier: string;
  dailyUsed: number;
  dailyLimit: number;
  message: string;
}

export async function startScrape(params: {
  keyword: string;
  location: string;
  limit?: number;
  concurrency?: number;
}): Promise<ScrapeResponse> {
  return api.post<ScrapeResponse>('/scrape', params);
}

export async function connectSSE(): Promise<EventSource> {
  const { token } = await api.post<{ token: string; expiresIn: number }>('/scrape/stream-token', {});
  return new EventSource(`/api/scrape/stream?token=${encodeURIComponent(token)}`);
}
