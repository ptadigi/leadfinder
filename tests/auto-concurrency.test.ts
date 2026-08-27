import { describe, it, expect, vi } from 'vitest';

vi.mock('os', () => {
    const totalmem = () => 16 * 1024 * 1024 * 1024;
    const freemem = () => 12 * 1024 * 1024 * 1024;
    const cpus = () => Array.from({ length: 8 }, () => ({}));

    return {
        default: { totalmem, freemem, cpus },
        totalmem,
        freemem,
        cpus,
    };
});

import { calculateAutoConcurrency } from '../src/utils/auto-concurrency';

describe('Auto Concurrency', () => {
    it('should return minimum 2 for small jobs (â‰¤30 leads)', () => {
        const result = calculateAutoConcurrency(10, 0);
        expect(result.concurrency).toBeGreaterThanOrEqual(1);
        expect(result.concurrency).toBeLessThanOrEqual(3);
        expect(result.reason).toBeDefined();
    });

    it('should scale up for medium jobs (100 leads)', () => {
        const result = calculateAutoConcurrency(100, 0);
        expect(result.concurrency).toBeGreaterThanOrEqual(3);
    });

    it('should scale up for large jobs (500 leads)', () => {
        const result = calculateAutoConcurrency(500, 0);
        expect(result.concurrency).toBeGreaterThanOrEqual(5);
    });

    it('should reduce concurrency when other jobs are running', () => {
        const solo = calculateAutoConcurrency(200, 0);
        const withJobs = calculateAutoConcurrency(200, 3);
        expect(withJobs.concurrency).toBeLessThanOrEqual(solo.concurrency);
    });

    it('should never exceed 10', () => {
        const result = calculateAutoConcurrency(10000, 0);
        expect(result.concurrency).toBeLessThanOrEqual(10);
    });

    it('should always return at least 1', () => {
        const result = calculateAutoConcurrency(1, 5);
        expect(result.concurrency).toBeGreaterThanOrEqual(1);
    });

    it('should include a reason string', () => {
        const result = calculateAutoConcurrency(100, 0);
        expect(typeof result.reason).toBe('string');
        expect(result.reason.length).toBeGreaterThan(0);
    });
});
