import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// payment.ts -> shared.ts constructs SupabaseDB at import; stub env + client.
function primeEnv() {
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_SERVICE_KEY = 'service-role-key';
  process.env.SUPABASE_KEY = 'anon-key';
  process.env.SEPAY_ACCESS_SECRET = 'unit-test-access-secret-0123456789';
  process.env.SEPAY_ACCESS_TOKEN_TTL_HOURS = '168';
}

async function loadPayment() {
  vi.doMock('@supabase/supabase-js', () => ({ createClient: vi.fn(() => ({})) }));
  return import('../src/api/routes/payment');
}

describe('source-code access token', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    primeEnv();
  });
  afterEach(() => {
    delete process.env.SEPAY_ACCESS_SECRET;
  });

  it('accepts a freshly issued token for its invoice', async () => {
    const { getSourceAccessToken, isValidSourceAccessToken } = await loadPayment();
    const token = getSourceAccessToken('LH-SOURCE-1');
    expect(isValidSourceAccessToken('LH-SOURCE-1', token)).toBe(true);
  });

  it('rejects a token bound to a different invoice', async () => {
    const { getSourceAccessToken, isValidSourceAccessToken } = await loadPayment();
    const token = getSourceAccessToken('LH-SOURCE-1');
    expect(isValidSourceAccessToken('LH-SOURCE-2', token)).toBe(false);
  });

  it('rejects a tampered MAC', async () => {
    const { getSourceAccessToken, isValidSourceAccessToken } = await loadPayment();
    const token = getSourceAccessToken('LH-SOURCE-1');
    const parts = token.split('.');
    parts[2] = parts[2].replace(/.$/, c => (c === 'a' ? 'b' : 'a'));
    expect(isValidSourceAccessToken('LH-SOURCE-1', parts.join('.'))).toBe(false);
  });

  it('rejects an expired token', async () => {
    const { isValidSourceAccessToken } = await loadPayment();
    // craft an already-expired token with the same secret
    const crypto = await import('crypto');
    const invoice = 'LH-SOURCE-1';
    const exp = Math.floor(Date.now() / 1000) - 10;
    const mac = crypto.createHmac('sha256', process.env.SEPAY_ACCESS_SECRET!).update(`${invoice}.${exp}`).digest('hex');
    expect(isValidSourceAccessToken(invoice, `${invoice}.${exp}.${mac}`)).toBe(false);
  });

  it('rejects legacy 32-hex truncated tokens (old forgeable format)', async () => {
    const { isValidSourceAccessToken } = await loadPayment();
    expect(isValidSourceAccessToken('LH-SOURCE-1', 'a'.repeat(32))).toBe(false);
  });

  it('fails closed to verify=false when secret is unset', async () => {
    delete process.env.SEPAY_ACCESS_SECRET;
    const { isValidSourceAccessToken } = await loadPayment();
    // any token cannot verify without a configured secret
    expect(isValidSourceAccessToken('LH-SOURCE-1', 'x.y.z')).toBe(false);
  });

  it('throws (fail-closed) when issuing a token without a secret', async () => {
    delete process.env.SEPAY_ACCESS_SECRET;
    const { getSourceAccessToken } = await loadPayment();
    expect(() => getSourceAccessToken('LH-SOURCE-1')).toThrow(/SEPAY_ACCESS_SECRET/);
  });
});
