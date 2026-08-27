import { describe, expect, it } from 'vitest';
import { injectCspNonce } from '../src/utils/csp';

describe('CSP nonce HTML injection', () => {
    it('adds a nonce meta tag before the closing head tag', () => {
        const html = '<!doctype html><html><head><title>Lead Hunter</title></head><body></body></html>';

        const result = injectCspNonce(html, 'nonce-123');

        expect(result).toContain('<meta name="csp-nonce" content="nonce-123">');
        expect(result.indexOf('<meta name="csp-nonce"')).toBeLessThan(result.indexOf('</head>'));
    });
});
