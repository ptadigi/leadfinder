import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import type { Server } from 'http';
import { AddressInfo } from 'net';

/**
 * Behavioral IPN tests: mount the real payment router on an ephemeral Express
 * app and drive it over HTTP. Supabase client + SePay SDK + settings are mocked.
 */

const ORDER = {
  id: 1, user_id: 'user-1', plan: 'pro', amount: 199000,
  invoice_number: 'LH-PRO-1', status: 'pending',
};

let updateProfileTierMock: ReturnType<typeof vi.fn>;
let orderRow: any;
let orderRetrieveMock: ReturnType<typeof vi.fn>;
let sepayCfg: any;

function primeEnv() {
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_SERVICE_KEY = 'service-role-key';
  process.env.SUPABASE_KEY = 'anon-key';
  process.env.SEPAY_ACCESS_SECRET = 'unit-test-access-secret-0123456789';
}

// Minimal Supabase query-builder mock supporting the chains used in the IPN path:
// from('orders').select('*').eq('invoice_number', x).limit(1)
// from('orders').update({...}).eq('id', x).eq('status','pending').select()
function makeClientMock() {
  return {
    from: vi.fn(() => {
      const builder: any = {
        _op: 'select',
        _payload: null,
        select: vi.fn(() => builder),
        update: vi.fn((p: any) => { builder._op = 'update'; builder._payload = p; return builder; }),
        eq: vi.fn(() => builder),
        limit: vi.fn(async () => ({ data: orderRow ? [orderRow] : [], error: null })),
        // update chain resolves via .select()
      };
      // .select() after update must return the updated rows (thenable)
      const origSelect = builder.select;
      builder.select = vi.fn(() => {
        if (builder._op === 'update') {
          return Promise.resolve().then(() => {
            if (!orderRow || orderRow.status !== 'pending') return { data: [], error: null };
            orderRow = { ...orderRow, ...builder._payload };
            return { data: [orderRow], error: null };
          });
        }
        return builder;
      });
      void origSelect;
      return builder;
    }),
  };
}

async function startServer(): Promise<{ server: Server; base: string }> {
  vi.doMock('@supabase/supabase-js', () => ({ createClient: vi.fn(() => makeClientMock()) }));
  vi.doMock('../src/settings', () => ({
    getPlans: () => ({ pro: { name: 'Pro', price: 199000 } }),
    getSepayConfig: () => sepayCfg,
  }));
  vi.doMock('../src/api/sepay-client', () => ({
    retrieveAuthoritativeOrder: (_cfg: any, invoice: string) => orderRetrieveMock(invoice),
  }));
  // updateProfileTier lives on the db singleton in shared.ts (SupabaseDB instance).
  vi.doMock('../src/storage/supabase-db', async () => {
    class SupabaseDB {
      getClient() { return makeClientMock(); }
      updateProfileTier(...args: any[]) { return updateProfileTierMock(...args); }
      verifyToken() { return null; }
    }
    return { SupabaseDB };
  });

  const paymentRouter = (await import('../src/api/routes/payment')).default;
  const app = express();
  app.use(express.json());
  app.use('/api', paymentRouter);
  return await new Promise((resolve) => {
    const server = app.listen(0, () => {
      const port = (server.address() as AddressInfo).port;
      resolve({ server, base: `http://127.0.0.1:${port}` });
    });
  });
}

describe('POST /api/payment/ipn (behavioral)', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    primeEnv();
    orderRow = { ...ORDER };
    updateProfileTierMock = vi.fn(async () => {});
    orderRetrieveMock = vi.fn(async () => ({ paid: true, amount: 199000, currency: 'VND', rawStatus: 'CAPTURED' }));
    sepayCfg = { merchant_id: 'M1', secret_key: 'SK', ipn_secret: 'IPN_SECRET', env: 'sandbox' };
  });
  afterEach(() => { delete process.env.SEPAY_ACCESS_SECRET; });

  async function post(base: string, headers: Record<string, string>, body: any) {
    const res = await fetch(`${base}/api/payment/ipn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
    return res;
  }

  const paidBody = {
    notification_type: 'ORDER_PAID',
    order: { order_invoice_number: 'LH-PRO-1', order_id: 'sepay-1' },
    transaction: { id: 'txn-1', payment_method: 'BANK_TRANSFER' },
  };

  it('rejects with 500 when no IPN secret configured (fail-closed)', async () => {
    sepayCfg = { merchant_id: '', secret_key: '', ipn_secret: '', env: 'sandbox' };
    const { server, base } = await startServer();
    try {
      const res = await post(base, {}, paidBody);
      expect(res.status).toBe(500);
      expect(updateProfileTierMock).not.toHaveBeenCalled();
    } finally { server.close(); }
  });

  it('rejects forged request with wrong secret (401)', async () => {
    const { server, base } = await startServer();
    try {
      const res = await post(base, { 'X-Secret-Key': 'WRONG' }, paidBody);
      expect(res.status).toBe(401);
      expect(updateProfileTierMock).not.toHaveBeenCalled();
    } finally { server.close(); }
  });

  it('rejects forged request with NO secret header (401)', async () => {
    const { server, base } = await startServer();
    try {
      const res = await post(base, {}, paidBody);
      expect(res.status).toBe(401);
      expect(updateProfileTierMock).not.toHaveBeenCalled();
    } finally { server.close(); }
  });

  it('grants entitlement on valid secret + authoritative paid order', async () => {
    const { server, base } = await startServer();
    try {
      const res = await post(base, { 'X-Secret-Key': 'IPN_SECRET' }, paidBody);
      expect(res.status).toBe(200);
      expect(orderRetrieveMock).toHaveBeenCalledWith('LH-PRO-1');
      expect(updateProfileTierMock).toHaveBeenCalledWith('user-1', 'pro');
      expect(orderRow.status).toBe('paid');
    } finally { server.close(); }
  });

  it('does NOT grant when authoritative order is not paid', async () => {
    orderRetrieveMock = vi.fn(async () => ({ paid: false, amount: 199000, currency: 'VND', rawStatus: 'PENDING' }));
    const { server, base } = await startServer();
    try {
      const res = await post(base, { 'X-Secret-Key': 'IPN_SECRET' }, paidBody);
      expect(res.status).toBe(200);
      expect(updateProfileTierMock).not.toHaveBeenCalled();
      expect(orderRow.status).toBe('pending');
    } finally { server.close(); }
  });

  it('does NOT grant on amount mismatch', async () => {
    orderRetrieveMock = vi.fn(async () => ({ paid: true, amount: 1000, currency: 'VND', rawStatus: 'CAPTURED' }));
    const { server, base } = await startServer();
    try {
      const res = await post(base, { 'X-Secret-Key': 'IPN_SECRET' }, paidBody);
      expect(res.status).toBe(200);
      expect(updateProfileTierMock).not.toHaveBeenCalled();
    } finally { server.close(); }
  });

  it('is idempotent: already-paid order does not re-grant', async () => {
    orderRow = { ...ORDER, status: 'paid' };
    const { server, base } = await startServer();
    try {
      const res = await post(base, { 'X-Secret-Key': 'IPN_SECRET' }, paidBody);
      expect(res.status).toBe(200);
      expect(updateProfileTierMock).not.toHaveBeenCalled();
    } finally { server.close(); }
  });

  it('returns 503 (retryable) when authoritative fetch fails', async () => {
    orderRetrieveMock = vi.fn(async () => { throw new Error('sepay down'); });
    const { server, base } = await startServer();
    try {
      const res = await post(base, { 'X-Secret-Key': 'IPN_SECRET' }, paidBody);
      expect(res.status).toBe(503);
      expect(updateProfileTierMock).not.toHaveBeenCalled();
    } finally { server.close(); }
  });
});
