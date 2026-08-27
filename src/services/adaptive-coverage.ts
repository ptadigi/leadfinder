import { CoverageQuery, createCoverageQueries, createKeywordPlan, normalizeLocationText } from '../utils/location-expander';

interface TaskLike {
    keyword?: string;
    location?: string;
    normalized_location?: string;
    status?: string;
    unique_count?: number;
    duplicate_count?: number;
    raw_count?: number;
    with_phone?: number;
    priority?: number;
}

export function createAdaptiveCoverageQueries(input: {
    keyword: string;
    location: string;
    target: number;
    found: number;
    tasks: TaskLike[];
}): CoverageQuery[] {
    const gap = Math.max(0, input.target - input.found);
    if (gap <= 0 || input.target < 100) return [];

    const completed = input.tasks.filter(task => task.status === 'completed');
    if (completed.length < 3) return [];

    const raw = completed.reduce((sum, task) => sum + (task.raw_count || 0), 0);
    const unique = completed.reduce((sum, task) => sum + (task.unique_count || 0), 0);
    const duplicate = completed.reduce((sum, task) => sum + (task.duplicate_count || 0), 0);
    const duplicateRate = raw > 0 ? duplicate / raw : 0;
    const uniquePerTask = unique / Math.max(1, completed.length);

    if (gap < Math.max(20, input.target * 0.15) && uniquePerTask >= 8) return [];

    const bestLocations = completed
        .filter(task => (task.unique_count || 0) > 0)
        .sort((a, b) => (b.unique_count || 0) - (a.unique_count || 0))
        .slice(0, 6)
        .map(task => task.location || input.location);
    const baseLocations = bestLocations.length ? bestLocations : [input.location];

    const keywords = createKeywordPlan(input.keyword, input.target)
        .concat([
            { keyword: `${input.keyword} mới mở`, priority: 640, source: 'adaptive' as const },
            { keyword: `${input.keyword} nổi bật`, priority: 620, source: 'adaptive' as const },
            { keyword: `${input.keyword} gần tôi`, priority: 600, source: 'adaptive' as const },
        ]);

    const locations = baseLocations.map((location, index) => ({
        location,
        level: 'exact' as const,
        priority: 620 - index,
        source: 'adaptive_wave' as const,
    }));

    const existing = new Set(input.tasks.map(task => `${(task.keyword || '').toLowerCase()}__${task.normalized_location || normalizeLocationText(task.location || '')}`));
    const cap = input.target >= 1000 ? 24 : input.target >= 500 ? 16 : 10;

    return createCoverageQueries(locations, keywords, input.target)
        .filter(query => {
            const key = `${query.keyword.toLowerCase()}__${query.normalizedLocation}`;
            return !existing.has(key);
        })
        .map((query, index) => ({
            ...query,
            source: duplicateRate >= 0.55 ? 'adaptive_wave_duplicate_escape' : 'adaptive_wave_gap_fill',
            priority: Math.max(100, query.priority - 300 - index),
        }))
        .slice(0, cap);
}
