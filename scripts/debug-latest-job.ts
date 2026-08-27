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
    const client = new Client({ connectionString: getConnectionString(), ssl: { rejectUnauthorized: false } });
    await client.connect();
    try {
        const jobs = await client.query(`
            select id, keyword, location, limit_count, status, progress, leads_found, total_found,
                   with_phone, with_email, error_message, started_at, completed_at, created_at, worker_id
            from public.scrape_jobs
            order by created_at desc
            limit 3;
        `);
        console.table(jobs.rows);

        if (jobs.rows[0]) {
            const jobId = jobs.rows[0].id;
            const leads = await client.query(`
                select count(*)::int as total,
                       count(*) filter (where phone is not null and phone <> '')::int as with_phone,
                       count(*) filter (where email is not null and email <> '')::int as with_email,
                       min(created_at) as first_lead,
                       max(created_at) as last_lead
                from public.leads
                where job_id = $1;
            `, [jobId]);
            console.log('latest_job_leads:', leads.rows[0]);
        }
    } finally {
        await client.end();
    }
}

main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
});
