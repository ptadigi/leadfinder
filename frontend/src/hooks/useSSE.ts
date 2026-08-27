import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../api/client';

export interface FeedEntry {
  type: 'start' | 'log' | 'lead_found' | 'complete' | 'error';
  message?: string;
  lead?: {
    name: string;
    phone?: string;
    email?: string;
    rating?: number;
    address?: string;
  };
  progress?: { current: number; total: number };
  keyword?: string;
  location?: string;
  totalLeads?: number;
  withPhone?: number;
  withEmail?: number;
}

export function useSSE() {
  const [entries, setEntries] = useState<FeedEntry[]>([]);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'running' | 'done' | 'error'>('idle');
  const esRef = useRef<EventSource | null>(null);

  const connect = useCallback(async () => {
    const authToken = await api.getToken();
    if (!authToken) return;

    // Close existing connection
    if (esRef.current) {
      esRef.current.close();
    }

    setStatus('connecting');
    setEntries([]);

    try {
      const { token } = await api.post<{ token: string; expiresIn: number }>('/scrape/stream-token', {});
      const es = new EventSource(`/api/scrape/stream?token=${encodeURIComponent(token)}`);
      esRef.current = es;

      es.onmessage = (e) => {
        try {
          const data: FeedEntry = JSON.parse(e.data);
          setEntries(prev => [...prev, data]);

          if (data.type === 'start') setStatus('running');
          if (data.type === 'complete') setStatus('done');
          if (data.type === 'error') setStatus('error');
        } catch {
          // ignore parse errors
        }
      };

      es.onerror = () => {
        setStatus('error');
        es.close();
      };
    } catch {
      setStatus('error');
    }

  }, []);

  const disconnect = useCallback(() => {
    if (esRef.current) {
      esRef.current.close();
      esRef.current = null;
    }
    setStatus('idle');
  }, []);

  const reset = useCallback(() => {
    disconnect();
    setEntries([]);
    setStatus('idle');
  }, [disconnect]);

  useEffect(() => {
    return () => {
      if (esRef.current) esRef.current.close();
    };
  }, []);

  return { entries, status, connect, disconnect, reset };
}
