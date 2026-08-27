import 'dotenv/config';
import { Client } from 'pg';
import fs from 'fs';
import path from 'path';

function getConnectionString(): string {
    const directUrl = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
    if (directUrl) return directUrl;

    const supabaseUrl = process.env.SUPABASE_URL;
    const password = process.env.SUPABASE_DB_PASSWORD;
    if (!supabaseUrl || !password) {
        throw new Error('Set DATABASE_URL, SUPABASE_DB_URL, or SUPABASE_DB_PASSWORD to run SQL migrations directly.');
    }

    const ref = new URL(supabaseUrl).hostname.split('.')[0];
    return `postgresql://postgres:${encodeURIComponent(password)}@db.${ref}.supabase.co:5432/postgres`;
}

async function main() {
    const sqlPath = path.join(process.cwd(), 'supabase', 'migrations', '20260501021000_fix_claim_next_job_rpc.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    const client = new Client({ connectionString: getConnectionString(), ssl: { rejectUnauthorized: false } });

    await client.connect();
    try {
        await client.query(sql);
        const result = await client.query(`
            select p.proname, pg_get_function_result(p.oid) as result_type
            from pg_proc p
            join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public'
              and p.proname = 'claim_next_job';
        `);
        console.log('Applied claim_next_job fix:', result.rows.map(row => `${row.proname} -> ${row.result_type}`).join(', '));
    } finally {
        await client.end();
    }
}

main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
});
