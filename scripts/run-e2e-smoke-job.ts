import 'dotenv/config';
import { Client } from 'pg';
import { randomUUID } from 'crypto';

function getConnectionString(): string {
    const supabaseUrl = process.env.SUPABASE_URL;
    const password = process.env.SUPABASE_DB_PASSWORD;
    if (!supabaseUrl || !password) throw new Error('Missing SUPABASE_URL or SUPABASE_DB_PASSWORD');
    const ref = new URL(supabaseUrl).hostname.split('.')[0];
    return `postgresql://postgres:${encodeURIComponent(password)}@db.${ref}.supabase.co:5432/postgres`;
}

async function sleep(ms: number) {
    await new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
    const client = new Client({ connectionString: getConnectionString(), ssl: { rejectUnauthorized: false } });
    await client.connect();
    try {
        const userRes = await client.query(`
            select user_id
            from public.scrape_jobs
            where user_id is not null
            order by created_at desc
            limit 1;
        `);
        const userId = userRes.rows[0]?.user_id;
        if (!userId) throw new Error('No user_id found from previous jobs');

        const jobId = randomUUID();
        await client.query(`
            insert into public.scrape_jobs (id, keyword, location, limit_count, concurrency, status, priority, user_id)
            values ($1, $2, $3, $4, $5, 'pending', 1, $6)
        `, [jobId, 'quán cà phê', 'Cần Thơ', 3, 2, userId]);

        console.log(`E2E smoke job created: ${jobId}`);

        const deadline = Date.now() + 8 * 60 * 1000;
        while (Date.now() < deadline) {
            const job = await client.query(`
                select id, status, progress, leads_found, limit_count, error_message
                from public.scrape_jobs
                where id = $1
            `, [jobId]);
            const row = job.rows[0];
            console.log(`status=${row.status} progress=${row.progress} leads=${row.leads_found}/${row.limit_count} error=${row.error_message || ''}`);

            if (['completed', 'failed', 'cancelled'].includes(row.status)) break;
            await sleep(10000);
        }

        const summary = await client.query(`
            select
                (select count(*)::int from public.leads where job_id = $1) as leads,
                (select count(*)::int from public.search_tasks where job_id = $1) as search_tasks,
                (select count(*)::int from public.coverage_events where job_id = $1) as coverage_events
        `, [jobId]);
        console.log('E2E summary:', summary.rows[0]);

        const taskRows = await client.query(`
            select location, status, raw_count, unique_count, duplicate_count, with_phone, with_email
            from public.search_tasks
            where job_id = $1
            order by created_at asc
            limit 10
        `, [jobId]);
        console.table(taskRows.rows);
    } finally {
        await client.end();
    }
}

main().catch(error => {
    console.error(error.message || error);
    process.exit(1);
});
