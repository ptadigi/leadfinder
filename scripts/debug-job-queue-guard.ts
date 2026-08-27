import 'dotenv/config';
import { Client } from 'pg';

function getConnectionString(): string {
    const directUrl = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
    if (directUrl) return directUrl;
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
            select id, keyword, location, limit_count, status, required_worker_version, worker_id, created_at
            from scrape_jobs
            order by created_at desc
            limit 8;
        `);
        console.table(jobs.rows);
    } finally {
        await client.end();
    }
}

main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
});
