import { supabase } from '../config/supabase';

const API_BASE = '/api';

class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
    this.name = 'ApiError';
  }
}

async function getToken(): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token || null;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers, signal: controller.signal });
  } catch (error: any) {
    if (error?.name === 'AbortError') throw new ApiError('Kết nối API quá lâu, vui lòng thử lại', 408);
    throw new ApiError('Không kết nối được backend', 0);
  } finally {
    window.clearTimeout(timeout);
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: 'Network error' }));
    const details = Array.isArray(body.details)
      ? `: ${body.details.map((item: any) => `${item.field || 'field'} ${item.message || ''}`).join(', ')}`
      : '';
    throw new ApiError(`${body.error || body.message || `HTTP ${res.status}`}${details}`, res.status, body.details);
  }

  // Handle file downloads
  const ct = res.headers.get('content-type');
  if (ct && (ct.includes('spreadsheet') || ct.includes('octet-stream'))) {
    return res.blob() as unknown as T;
  }

  return res.json();
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PUT', body: body ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  getToken,
};
