import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CrmSyncService } from '../src/services/crm-sync';
import { Lead } from '../src/models/lead';

const lead: Lead = {
  google_place_id: 'place-1',
  name: 'Nha hang Song Bien',
  phone: '0909123456',
  email: 'sales@example.com',
  website: 'https://songbien.example.com',
  address: 'Mui Ne, Phan Thiet',
  rating: 4.8,
  review_count: 88,
  category: 'Restaurant',
  thumbnail_url: null,
  latitude: null,
  longitude: null,
  opening_hours: null,
  search_keyword: 'Nha hang',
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

describe('CrmSyncService', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('syncs leads to Getfly customers with authtoken header', async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(201, 'created'));
    const service = new CrmSyncService();

    const result = await service.sync({
      config: { crmProvider: 'getfly', baseUrl: 'https://demo.getflycrm.com/', apiKey: 'getfly-key', target: 'customers' },
    }, [lead], 'crm');

    expect(result).toMatchObject({ crmProvider: 'getfly', rowsSent: 1, statusCode: 201 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://demo.getflycrm.com/api/customers');
    expect(options.headers).toMatchObject({ 'Content-Type': 'application/json', authtoken: 'getfly-key' });

    const body = JSON.parse(options.body);
    expect(body).toMatchObject({ company: 'Nha hang Song Bien', phonenumber: '0909123456', website: 'https://songbien.example.com', address: 'Mui Ne, Phan Thiet' });
    expect(body.description).toContain('Nguồn: LeadFinder');
    expect(body.description).toContain('Google Maps: https://www.google.com/maps/search/');
  });

  it('syncs leads to Getfly leads endpoint when target is leads', async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(200, 'ok'));
    const service = new CrmSyncService();

    await service.sync({
      config: { crmProvider: 'getfly', baseUrl: 'https://demo.getflycrm.com', apiKey: 'getfly-key', target: 'leads' },
    }, [lead], 'crm');

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://demo.getflycrm.com/api/leads');
    expect(JSON.parse(options.body)).toMatchObject({ name: 'Nha hang Song Bien', source: 'LeadFinder', status: 'new' });
  });

  it('gets a MISA token then posts customers with authorization headers', async () => {
    fetchMock
      .mockResolvedValueOnce(mockResponse(200, JSON.stringify({ data: 'misa-token' })))
      .mockResolvedValueOnce(mockResponse(200, 'created'));
    const service = new CrmSyncService();

    const result = await service.sync({
      config: { crmProvider: 'misa_amis', apiBaseUrl: 'https://amis.example.com/api/v2/', clientId: 'app-id', clientSecret: 'secret' },
    }, [lead], 'crm');

    expect(result).toMatchObject({ crmProvider: 'misa_amis', rowsSent: 1, statusCode: 200 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe('https://amis.example.com/api/v2/Account');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ client_id: 'app-id', client_secret: 'secret' });

    const [customerUrl, customerOptions] = fetchMock.mock.calls[1];
    expect(customerUrl).toBe('https://amis.example.com/api/v2/Customers');
    expect(customerOptions.headers).toMatchObject({ 'Content-Type': 'application/json', Authorization: 'Bearer misa-token', Clientid: 'app-id' });
    expect(JSON.parse(customerOptions.body)).toMatchObject({ account_name: 'Nha hang Song Bien', phone: '0909123456', source: 'LeadFinder' });
  });
});
