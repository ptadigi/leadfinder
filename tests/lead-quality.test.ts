import { describe, expect, it } from 'vitest';
import { Lead } from '../src/models/lead';
import { analyzeLeadQuality } from '../src/utils/lead-quality';

function makeLead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: 1,
    google_place_id: 'place-1',
    name: 'Nha hang Hai San Bien Xanh',
    phone: '0912 345 678',
    email: 'contact@bienxanh.vn',
    website: 'https://bienxanh.vn',
    address: '123 Nguyen Trai, Quan 1, TP HCM',
    rating: 4.5,
    review_count: 120,
    category: 'Nha hang hai san',
    thumbnail_url: null,
    latitude: null,
    longitude: null,
    opening_hours: null,
    search_keyword: 'nha hang hai san',
    search_location: 'TP HCM',
    job_id: 'job-1',
    user_id: 'user-1',
    synced_to_cloud: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

describe('Lead quality scoring', () => {
  it('marks complete leads with mobile phone as hot leads', () => {
    const result = analyzeLeadQuality(makeLead());

    expect(result.score).toBeGreaterThanOrEqual(80);
    expect(result.label).toBe('Hot Lead');
    expect(result.phoneType).toBe('mobile');
    expect(result.phoneStatus).toBe('valid');
    expect(result.emailStatus).toBe('valid');
  });

  it('scores landline-only leads lower than mobile leads but still usable', () => {
    const result = analyzeLeadQuality(makeLead({ phone: '(028) 1234 5678' }));

    expect(result.phoneType).toBe('landline');
    expect(result.phoneStatus).toBe('valid');
    expect(result.score).toBeLessThan(analyzeLeadQuality(makeLead()).score);
    expect(['Good Lead', 'Hot Lead']).toContain(result.label);
  });

  it('penalizes leads without phone heavily', () => {
    const result = analyzeLeadQuality(makeLead({ phone: null }));

    expect(result.phoneType).toBe('missing');
    expect(result.phoneStatus).toBe('missing');
    expect(result.score).toBeLessThan(70);
    expect(result.reasons).toContain('Missing or invalid phone');
  });

  it('flags suspicious email without failing the full lead', () => {
    const result = analyzeLeadQuality(makeLead({ email: 'noreply@example.com' }));

    expect(result.emailStatus).toBe('suspicious');
    expect(result.breakdown.contactability).toBe(5);
    expect(result.reasons).toContain('Email looks suspicious');
  });

  it('marks thin records as low quality', () => {
    const result = analyzeLeadQuality(makeLead({
      google_place_id: '',
      name: 'A',
      phone: '123',
      email: null,
      website: null,
      address: null,
      rating: null,
      review_count: null,
      category: null,
      search_keyword: '',
    }));

    expect(result.label).toBe('Low Quality');
    expect(result.score).toBeLessThan(35);
  });
});
