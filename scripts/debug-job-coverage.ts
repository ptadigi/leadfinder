import 'dotenv/config';
import { Client } from 'pg';

function getConnectionString(): string {
    const supabaseUrl = process.env.SUPABASE_URL;
    const password = process.env.SUPABASE_DB_PASSWORD;
    if (!supabaseUrl || !password) throw new Error('Missing SUPABASE_URL or SUPABASE_DB_PASSWORD');
    const ref = new URL(supabaseUrl).hostname.split('.')[0];
    return `postgresql://postgres:${encodeURIComponent(password)}@db.${ref}.supabase.co:5432/postgres`;
}

async function main() {
    const jobId = process.argv[2];
    if (!jobId) throw new Error('Usage: ts-node scripts/debug-job-coverage.ts <jobId>');
    const client = new Client({ connectionString: getConnectionString(), ssl: { rejectUnauthorized: false } });
    await client.connect();
    try {
        const counts = await client.query(`
            select
                (select count(*)::int from public.leads where job_id = $1) as leads,
                (select count(*)::int from public.search_tasks where job_id = $1) as search_tasks,
                (select count(*)::int from public.coverage_events where job_id = $1) as coverage_events
        `, [jobId]);
        console.log('counts:', counts.rows[0]);
        const tasks = await client.query(`
            select location,status,raw_count,unique_count,duplicate_count,with_phone,with_email
            from public.search_tasks
            where job_id = $1
            order by created_at asc
        `, [jobId]);
        console.table(tasks.rows);
    } finally {
        await client.end();
    }
}

main().catch(error => {
    console.error(error.message || error);
    process.exit(1);
});
