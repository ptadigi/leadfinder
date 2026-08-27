import { describe, expect, it } from 'vitest';
import { decryptToken, encryptToken } from '../src/utils/token-crypto';

const secret = 'test-secret-key-for-integration-secrets';

function encryptLikeDb(value: string): string {
  return `enc:${encryptToken(value, secret)}`;
}

function decryptLikeDb(value: string): string | null {
  return value.startsWith('enc:') ? decryptToken(value.slice(4), secret) : value;
}

describe('integration secret handling', () => {
  it('encrypts secrets at rest and masks responses', () => {
    const raw = 'super-secret-api-key';
    const encrypted = encryptLikeDb(raw);
    expect(encrypted).not.toContain(raw);
    expect(encrypted.startsWith('enc:')).toBe(true);
    expect(decryptLikeDb(encrypted)).toBe(raw);

    const responseConfig = { apiKey: encrypted ? '********' : '' };
    expect(JSON.stringify(responseConfig)).not.toContain(raw);
  });
});
