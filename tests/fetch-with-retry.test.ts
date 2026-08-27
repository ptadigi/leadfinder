import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchWithRetry } from '../src/utils/fetch-with-retry';

describe('fetchWithRetry', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('retries 5xx responses and returns the successful response', async () => {
    vi.useFakeTimers();
    fetchMock
      .mockResolvedValueOnce(new Response('temporary', { status: 500 }))
      .mockResolvedValueOnce(new Response('ok', { status: 200 }));

    const promise = fetchWithRetry('https://api.example.com/sync', { retries: 1, retryDelayMs: 10 });
    await vi.advanceTimersByTimeAsync(10);
    const response = await promise;

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not retry 4xx responses except 429', async () => {
    fetchMock.mockResolvedValueOnce(new Response('bad request', { status: 400 }));

    const response = await fetchWithRetry('https://api.example.com/sync', { retries: 2, retryDelayMs: 1 });

    expect(response.status).toBe(400);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('throws the final error after network retries are exhausted', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));

    await expect(fetchWithRetry('https://api.example.com/sync', { retries: 2, retryDelayMs: 1 }))
      .rejects.toThrow('network down');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
