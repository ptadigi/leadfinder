import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebhookSyncService } from '../src/services/webhook-sync';
import { Lead } from '../src/models/lead';

const lead: Lead = {
  google_place_id: 'place-1',
  name: 'Cafe Bien Xanh',
  phone: '0912345678',
  email: 'hello@example.com',
  website: 'https://example.com',
  address: 'Phan Thiet',
  rating: 4.5,
  review_count: 20,
  category: 'Cafe',
  thumbnail_url: null,
  latitude: null,
  longitude: null,
  opening_hours: null,
  search_keyword: 'Quan ca phe',
  search_location: 'Phan Thiet',
  job_id: 'job-1',
  user_id: 'user-1',
  synced_to_cloud: 0,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

function mockResponse(status = 200, body = 'ok') {
  return new Response(body, { status });
}

describe('WebhookSyncService', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-02T03:04:05.000Z'));
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('sends a real webhook payload with exported lead rows', async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(202, 'accepted'));
    const service = new WebhookSyncService();

    const result = await service.sync({ id: 'int-1', config: { webhookUrl: 'https://hooks.example.com/leadfinder' } }, [lead], 'crm');

    expect(result).toMatchObject({ endpoint: 'https://hooks.example.com/leadfinder', rowsSent: 1, statusCode: 202 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://hooks.example.com/leadfinder');
    expect(options.method).toBe('POST');
    expect(options.headers).toMatchObject({ 'Content-Type': 'application/json', 'User-Agent': 'LeadFinder-Webhook/1.0' });

    const payload = JSON.parse(options.body);
    expect(payload).toMatchObject({ source: 'LeadFinder', integrationId: 'int-1', preset: 'crm', count: 1 });
    expect(payload.leads[0]).toMatchObject({ name: 'Cafe Bien Xanh', phone: '0912345678', email: 'hello@example.com', source: 'LeadFinder / Google Maps' });
  });

  it('throws when webhook returns a non-OK response', async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(400, 'bad request'));
    const service = new WebhookSyncService();

    await expect(service.sync({ id: 'int-1', config: { webhookUrl: 'https://hooks.example.com/fail' } }, [lead], 'crm'))
      .rejects.toThrow('Webhook trả về HTTP 400');
  });

  it('sends a connection.test event', async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(200, 'ok'));
    const service = new WebhookSyncService();

    await expect(service.testConnection({ config: { webhookUrl: 'https://hooks.example.com/test' } })).resolves.toEqual({ ok: true, message: 'Webhook nhận dữ liệu thành công' });

    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(payload).toEqual({ source: 'LeadFinder', event: 'connection.test', sentAt: '2026-01-02T03:04:05.000Z' });
  });
});
