import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('SupabaseDB tenant isolation', () => {
    beforeEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
        process.env.SUPABASE_URL = 'https://example.supabase.co';
        process.env.SUPABASE_SERVICE_KEY = 'service-role-key';
        process.env.SUPABASE_KEY = 'anon-key';
    });

    it('inserts leads through the atomic counter RPC with tenant ownership', async () => {
        const maybeSingle = vi.fn().mockResolvedValue({ data: { inserted: true, id: 1, hasPhone: false, hasEmail: false }, error: null });
        const rpc = vi.fn(() => ({ maybeSingle }));
        const fakeClient = { rpc };

        vi.doMock('@supabase/supabase-js', () => ({
            createClient: vi.fn(() => fakeClient),
        }));

        const { SupabaseDB } = await import('../src/storage/supabase-db');
        const db = new SupabaseDB();

        const inserted = await db.upsertMany([
            {
                google_place_id: 'place-1',
                name: 'Cafe',
                search_keyword: 'coffee',
                search_location: 'Bangkok',
            },
        ], 'user-1');

        expect(inserted).toBe(1);
        expect(rpc).toHaveBeenCalledWith('insert_lead_and_increment_counters', {
            p_lead: expect.objectContaining({
                google_place_id: 'place-1',
                user_id: 'user-1',
            }),
        });
    });

    it('ignores invalid null-like RPC job payloads', async () => {
        const maybeSingle = vi.fn().mockResolvedValue({ data: { id: null, keyword: null, location: null, limit_count: null }, error: null });
        const rpc = vi.fn(() => ({ maybeSingle }));
        const fakeClient = { rpc };

        vi.doMock('@supabase/supabase-js', () => ({
            createClient: vi.fn(() => fakeClient),
        }));

        const { SupabaseDB } = await import('../src/storage/supabase-db');
        const db = new SupabaseDB();

        await expect(db.claimNextJob('worker-coverage-v1-test')).resolves.toBeNull();
    });

    it('queries selected leads through user ownership instead of returning null-owned rows', async () => {
        const eq = vi.fn().mockResolvedValue({ data: [], error: null });
        const inFilter = vi.fn(() => ({ eq }));
        const select = vi.fn(() => ({ in: inFilter }));
        const fakeClient = {
            from: vi.fn(() => ({ select })),
        };

        vi.doMock('@supabase/supabase-js', () => ({
            createClient: vi.fn(() => fakeClient),
        }));

        const { SupabaseDB } = await import('../src/storage/supabase-db');
        const db = new SupabaseDB();

        await (db as any).getLeadsByIdsForUser([1, 2], 'user-1');

        expect(fakeClient.from).toHaveBeenCalledWith('leads');
        expect(select).toHaveBeenCalledWith('*');
        expect(inFilter).toHaveBeenCalledWith('id', [1, 2]);
        expect(eq).toHaveBeenCalledWith('user_id', 'user-1');
    });
});
