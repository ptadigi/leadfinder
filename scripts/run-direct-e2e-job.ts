import 'dotenv/config';
import { randomUUID } from 'crypto';
import { SupabaseDB } from '../src/storage/supabase-db';
import { BrowserPool } from '../src/worker/browser-pool';
import { JobProcessor } from '../src/worker/job-processor';
import { ScrapeJob } from '../src/models/lead';

async function main() {
    const db = new SupabaseDB();
    const client = db.getClient();
    const { data: recentJob, error: userError } = await client
        .from('scrape_jobs')
        .select('user_id')
        .not('user_id', 'is', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
    if (userError || !recentJob?.user_id) throw new Error(userError?.message || 'No user_id found');

    const jobId = randomUUID();
    const now = new Date().toISOString();
    const job: ScrapeJob = {
        id: jobId,
        keyword: 'quán cà phê',
        location: 'Cần Thơ',
        limit_count: 3,
        concurrency: 2,
        status: 'running',
        total_found: 0,
        with_phone: 0,
        with_email: 0,
        error_message: null,
        started_at: now,
        completed_at: null,
        created_at: now,
        worker_id: 'direct-e2e',
        progress: 0,
        leads_found: 0,
        last_heartbeat: Date.now(),
        priority: 1,
        claimed_at: now,
        user_id: recentJob.user_id,
    };

    await client.from('scrape_jobs').insert(job);
    console.log(`Direct E2E job inserted: ${jobId}`);

    const pool = new BrowserPool();
    const processor = new JobProcessor(job, db, pool, 'direct-e2e');
    try {
        await processor.execute();
    } finally {
        await pool.shutdown();
    }

    const [{ data: finalJob }, { count: leads }, { count: tasks }, { count: events }] = await Promise.all([
        client.from('scrape_jobs').select('*').eq('id', jobId).maybeSingle(),
        client.from('leads').select('*', { count: 'exact', head: true }).eq('job_id', jobId),
        client.from('search_tasks').select('*', { count: 'exact', head: true }).eq('job_id', jobId),
        client.from('coverage_events').select('*', { count: 'exact', head: true }).eq('job_id', jobId),
    ]);

    const { data: taskRows } = await client
        .from('search_tasks')
        .select('location,status,raw_count,unique_count,duplicate_count,with_phone,with_email')
        .eq('job_id', jobId)
        .order('created_at', { ascending: true });

    console.log('Direct E2E final job:', finalJob);
    console.log('Direct E2E counts:', { leads, tasks, events });
    console.table(taskRows || []);
}

main().catch(error => {
    console.error(error);
    process.exit(1);
});
