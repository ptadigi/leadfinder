import { describe, expect, it } from 'vitest';
import { findDuplicateGroups } from '../src/services/duplicate-merge';
import { Lead } from '../src/models/lead';

function lead(input: Partial<Lead>): Lead {
  return {
    id: input.id || 1,
    google_place_id: input.google_place_id || `place-${input.id}`,
    name: input.name || 'Cafe A',
    phone: input.phone ?? null,
    email: input.email ?? null,
    website: input.website ?? null,
    address: input.address || '123 Nguyen Trai, Quan 1',
    rating: input.rating ?? null,
    review_count: input.review_count ?? null,
    category: input.category ?? null,
    thumbnail_url: input.thumbnail_url ?? null,
    latitude: null,
    longitude: null,
    opening_hours: null,
    search_keyword: 'cafe',
    search_location: 'hcm',
    job_id: null,
    user_id: 'user-1',
    synced_to_cloud: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
}

describe('duplicate merge suggestions', () => {
  it('groups leads by normalized phone and picks richer primary', () => {
    const groups = findDuplicateGroups([
      lead({ id: 1, phone: '+84912345678' }),
      lead({ id: 2, phone: '0912 345 678', website: 'https://example.com', email: 'a@example.com' }),
    ]);

    const phoneGroup = groups.find(group => group.reason === 'phone');
    expect(phoneGroup).toMatchObject({ reason: 'phone', primaryId: 2, score: 95 });
    expect(phoneGroup?.leadIds).toEqual([1, 2]);
  });

  it('groups leads by normalized name and address', () => {
    const groups = findDuplicateGroups([
      lead({ id: 1, name: 'Cà phê Biển Xanh', address: '10 Nguyễn Đình Chiểu, Phan Thiết' }),
      lead({ id: 2, name: 'Ca phe Bien Xanh', address: '10 Nguyen Dinh Chieu Phan Thiet' }),
    ]);

    expect(groups.some(group => group.reason === 'name_address')).toBe(true);
  });
});
