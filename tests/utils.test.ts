import { describe, it, expect } from 'vitest';

/**
 * Test utility functions used across the project
 */
describe('Utility Functions', () => {
    describe('sanitizeInput', () => {
        // Inline the sanitize function to test without importing server
        const sanitizeInput = (str: string): string =>
            str.replace(/[<>\"';(){}]/g, '').trim().slice(0, 200);

        it('should strip HTML/script tags', () => {
            expect(sanitizeInput('<script>alert("xss")</script>')).toBe('scriptalertxss/script');
        });

        it('should strip dangerous characters', () => {
            expect(sanitizeInput('test"; DROP TABLE')).toBe('test DROP TABLE');
        });

        it('should trim whitespace', () => {
            expect(sanitizeInput('  hello  ')).toBe('hello');
        });

        it('should truncate to 200 chars max', () => {
            const long = 'a'.repeat(300);
            expect(sanitizeInput(long).length).toBe(200);
        });

        it('should keep normal Vietnamese text', () => {
            expect(sanitizeInput('Nhà hàng Hà Nội')).toBe('Nhà hàng Hà Nội');
        });

        it('should keep normal English text', () => {
            expect(sanitizeInput('Restaurant New York')).toBe('Restaurant New York');
        });
    });

    describe('Email Validation', () => {
        const emailRegex = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/;

        it('should match valid emails', () => {
            expect(emailRegex.test('test@example.com')).toBe(true);
            expect(emailRegex.test('user.name@domain.co.uk')).toBe(true);
            expect(emailRegex.test('info+tag@company.vn')).toBe(true);
        });

        it('should not match invalid emails', () => {
            expect(emailRegex.test('not-an-email')).toBe(false);
            expect(emailRegex.test('@nodomain')).toBe(false);
            expect(emailRegex.test('user@.com')).toBe(false);
        });
    });
});
