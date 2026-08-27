import { describe, expect, it } from 'vitest';
import { createCoveragePlan, expandLocation, normalizeLocationText, resolveLocation } from '../src/utils/location-expander';

describe('Location expander', () => {
  it('normalizes Vietnamese administrative text for fuzzy matching', () => {
    expect(normalizeLocationText('Tỉnh Bà Rịa - Vũng Tàu')).toBe('ba ria vung tau');
    expect(normalizeLocationText('TP. Hồ Chí Minh')).toBe('ho chi minh');
    expect(normalizeLocationText('Thị xã Phú Mỹ, Bà Rịa Vũng Tàu')).toBe('phu my ba ria vung tau');
  });

  it('does not expand small target jobs', async () => {
    await expect(expandLocation('Cần Thơ', 70)).resolves.toEqual(['Cần Thơ']);
  });

  it('expands a recognized province into smaller locations for large targets', async () => {
    const locations = await expandLocation('Cần Thơ', 200);

    expect(locations[0]).toBe('Cần Thơ');
    expect(locations.length).toBeGreaterThan(1);
    expect(locations.some(location => normalizeLocationText(location).includes('can tho'))).toBe(true);
  });

  it('keeps exact location first when expanding', async () => {
    const locations = await expandLocation('Đà Nẵng', 500);

    expect(locations[0]).toBe('Đà Nẵng');
    expect(new Set(locations.map(normalizeLocationText)).size).toBe(locations.length);
  });

  it('returns resolution confidence for known Vietnamese locations', async () => {
    const resolution = await resolveLocation('Cần Thơ');

    expect(resolution.confidence).toBeGreaterThan(0.5);
    expect(['province', 'district', 'ward']).toContain(resolution.level);
  });

  it('creates a priority coverage plan with exact query first', async () => {
    const plan = await createCoveragePlan('Cần Thơ', 500, 'Quán cà phê');

    expect(plan.locations[0]).toMatchObject({ location: 'Cần Thơ', source: 'exact' });
    expect(plan.locations.every((item, index, list) => index === 0 || list[index - 1].priority >= item.priority)).toBe(true);
    expect(plan.queries[0]).toMatchObject({ keyword: 'Quán cà phê', location: 'Cần Thơ' });
  });

  it('adds controlled keyword variants for large targets', async () => {
    const plan = await createCoveragePlan('Cần Thơ', 500, 'Quán cà phê');
    const keywords = plan.keywords.map(item => normalizeLocationText(item.keyword));

    expect(keywords).toContain('ca phe');
    expect(keywords).toContain('cafe');
    expect(plan.queries.length).toBeGreaterThan(plan.locations.length);
    expect(plan.queries.every((item, index, list) => index === 0 || list[index - 1].priority >= item.priority)).toBe(true);
  });
});
