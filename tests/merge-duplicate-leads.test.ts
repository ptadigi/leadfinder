import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Regression: mergeDuplicateLeads must never delete duplicate rows unless the
 * primary was successfully enriched. Previously a failed enrich update still
 * proceeded to delete, permanently losing donor data.
 */

const PRIMARY = {
  id: 1, user_id: 'user-1', google_place_id: 'p1', name: 'Cafe A',
  phone: null, email: null, website: null, address: '1 Le Loi',
  rating: null, review_count: null, category: null, thumbnail_url: null,
  opening_hours: null, search_keyword: 'cafe', search_location: 'hcm',
  job_id: 'job-1', synced_to_cloud: 0, created_at: '', updated_at: '',
};
const DUP = { ...PRIMARY, id: 2, google_place_id: 'p2', phone: '0912345678', email: 'a@b.vn' };

function primeEnv() {
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_SERVICE_KEY = 'service-role-key';
  process.env.SUPABASE_KEY = 'anon-key';
}

/**
 * Build a Supabase-ish client where behavior of the leads UPDATE and the RPC
 * are configurable per-test.
 */
function makeClient(opts: {
  rpcError?: { message: string } | null;
  updateRows?: any[];
  updateError?: { message: string } | null;
  deleteSpy?: ReturnType<typeof vi.fn>;
}) {
  const deleteSpy = opts.deleteSpy ?? vi.fn();
  return {
    rpc: vi.fn(async () => ({ data: null, error: opts.rpcError ?? { message: 'function public.merge_duplicate_leads_atomic does not exist' } })),
    from: vi.fn((table: string) => {
      const b: any = {};
      b.select = vi.fn(() => b);
      b.in = vi.fn(() => b);
      b.eq = vi.fn(() => b);
      b.insert = vi.fn(async () => ({ error: null }));
      b.update = vi.fn(() => {
        const u: any = {};
        u.eq = vi.fn(() => u);
        u.select = vi.fn(async () => ({ data: opts.updateRows ?? [{ id: 1 }], error: opts.updateError ?? null }));
        return u;
      });
      b.delete = vi.fn(() => {
        const d: any = {};
        d.in = vi.fn(() => d);
        d.eq = vi.fn(() => d);
        d.select = vi.fn(async () => { deleteSpy(table); return { data: [{ id: 2 }], error: null }; });
        return d;
      });
      return b;
    }),
    _deleteSpy: deleteSpy,
  } as any;
}

async function loadDb(client: any) {
  vi.doMock('@supabase/supabase-js', () => ({ createClient: vi.fn(() => client) }));
  const { SupabaseDB } = await import('../src/storage/supabase-db');
  const db: any = new SupabaseDB();
  // stub tenant-scoped fetch used by mergeDuplicateLeads
  db.getLeadsByIdsForUser = vi.fn(async () => [PRIMARY, DUP]);
  return db;
}

describe('mergeDuplicateLeads safety', () => {
  beforeEach(() => { vi.resetModules(); vi.clearAllMocks(); primeEnv(); });

  it('uses the atomic RPC when available and does not hand-delete', async () => {
    const deleteSpy = vi.fn();
    const client = makeClient({ rpcError: null, deleteSpy });
    client.rpc = vi.fn(async () => ({ data: 1, error: null }));
    const db = await loadDb(client);

    const res = await db.mergeDuplicateLeads('user-1', 1, [2]);
    expect(res.merged).toBe(1);
    expect(client.rpc).toHaveBeenCalledWith('merge_duplicate_leads_atomic', expect.objectContaining({
      p_user_id: 'user-1', p_primary_id: 1, p_duplicate_ids: [2],
    }));
    expect(deleteSpy).not.toHaveBeenCalled();
  });

  it('does NOT delete duplicates when the enrich update errors (fallback path)', async () => {
    const deleteSpy = vi.fn();
    const client = makeClient({ updateError: { message: 'update boom' }, deleteSpy });
    const db = await loadDb(client);

    await expect(db.mergeDuplicateLeads('user-1', 1, [2])).rejects.toThrow(/enrich/);
    expect(deleteSpy).not.toHaveBeenCalled();
  });

  it('does NOT delete duplicates when the enrich update affects 0 rows', async () => {
    const deleteSpy = vi.fn();
    const client = makeClient({ updateRows: [], deleteSpy });
    const db = await loadDb(client);

    await expect(db.mergeDuplicateLeads('user-1', 1, [2])).rejects.toThrow(/0 rows/);
    expect(deleteSpy).not.toHaveBeenCalled();
  });

  it('surfaces a real RPC error instead of silently falling back to non-atomic delete', async () => {
    const deleteSpy = vi.fn();
    const client = makeClient({ rpcError: { message: 'permission denied for relation leads' }, deleteSpy });
    const db = await loadDb(client);

    await expect(db.mergeDuplicateLeads('user-1', 1, [2])).rejects.toThrow(/rpc/);
    expect(deleteSpy).not.toHaveBeenCalled();
  });

  it('deletes duplicates only after a successful enrich (fallback path)', async () => {
    const deleteSpy = vi.fn();
    const client = makeClient({ updateRows: [{ id: 1 }], deleteSpy });
    const db = await loadDb(client);

    const res = await db.mergeDuplicateLeads('user-1', 1, [2]);
    expect(res.merged).toBe(1);
    expect(deleteSpy).toHaveBeenCalledWith('leads');
  });
});
