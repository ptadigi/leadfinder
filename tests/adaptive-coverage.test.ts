import { describe, expect, it } from 'vitest';
import { createAdaptiveCoverageQueries } from '../src/services/adaptive-coverage';

describe('Adaptive Coverage', () => {
    it('creates second-wave queries when target gap remains after completed tasks', () => {
        const queries = createAdaptiveCoverageQueries({
            keyword: 'Quán cà phê',
            location: 'Phan Thiết',
            target: 500,
            found: 120,
            tasks: [
                { keyword: 'Quán cà phê', location: 'Phan Thiết', normalized_location: 'quan ca phe__phan thiet', status: 'completed', raw_count: 80, unique_count: 40, duplicate_count: 40 },
                { keyword: 'cafe', location: 'Phan Thiết', normalized_location: 'cafe__phan thiet', status: 'completed', raw_count: 60, unique_count: 30, duplicate_count: 30 },
                { keyword: 'coffee shop', location: 'Phan Thiết', normalized_location: 'coffee shop__phan thiet', status: 'completed', raw_count: 50, unique_count: 20, duplicate_count: 30 },
            ],
        });

        expect(queries.length).toBeGreaterThan(0);
        expect(queries.some(query => query.source.includes('adaptive_wave'))).toBe(true);
        expect(queries.every(query => query.normalizedLocation)).toBe(true);
    });

    it('does not create wave when target is already reached', () => {
        const queries = createAdaptiveCoverageQueries({
            keyword: 'Spa',
            location: 'Đà Nẵng',
            target: 100,
            found: 100,
            tasks: [
                { keyword: 'Spa', location: 'Đà Nẵng', normalized_location: 'spa__da nang', status: 'completed', raw_count: 120, unique_count: 100, duplicate_count: 20 },
            ],
        });

        expect(queries).toEqual([]);
    });
});
