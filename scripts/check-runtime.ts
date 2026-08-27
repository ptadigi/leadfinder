import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

async function fetchJson(url: string, token?: string): Promise<{ ok: boolean; status?: number; data?: any; error?: string }> {
    try {
        const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : undefined });
        const data = await response.json().catch(() => null);
        return { ok: response.ok, status: response.status, data };
    } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
}

async function main() {
    const apiBase = process.env.RUNTIME_API_BASE || 'http://localhost:3456/api';
    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_KEY;
    const report: Record<string, unknown> = { apiBase, checkedAt: new Date().toISOString() };

    const health = await fetchJson(`${apiBase}/health`);
    report.backend = health.ok ? { ok: true, status: health.status, database: health.data?.database, uptime: health.data?.uptime } : { ok: false, status: health.status, error: health.error || health.data?.error };

    if (supabaseUrl && serviceKey) {
        const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
        const [{ count: queued }, { count: running }, { count: stale }, { data: workers }] = await Promise.all([
            supabase.from('scrape_jobs').select('*', { count: 'exact', head: true }).in('status', ['queued', 'pending']),
            supabase.from('scrape_jobs').select('*', { count: 'exact', head: true }).eq('status', 'running'),
            supabase.from('scrape_jobs').select('*', { count: 'exact', head: true }).eq('status', 'running').lt('last_heartbeat', Date.now() - 60000),
            supabase.from('worker_heartbeats').select('*').gte('last_seen_at', new Date(Date.now() - 45000).toISOString()).order('last_seen_at', { ascending: false }),
        ]);
        report.queue = { queued: queued || 0, running: running || 0, stale: stale || 0 };
        report.workers = { online: workers?.length || 0, rows: (workers || []).map((worker: any) => ({ worker_id: worker.worker_id, version: worker.version, active_jobs: worker.active_jobs, slots: worker.browser_slots, last_seen_at: worker.last_seen_at })) };
    } else {
        report.database = { ok: false, error: 'SUPABASE_URL/SUPABASE_SERVICE_KEY missing' };
    }

    console.log(JSON.stringify(report, null, 2));
    const backendOk = Boolean((report.backend as any)?.ok);
    const staleCount = Number((report.queue as any)?.stale || 0);
    process.exit(backendOk && staleCount === 0 ? 0 : 1);
}

main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
});
