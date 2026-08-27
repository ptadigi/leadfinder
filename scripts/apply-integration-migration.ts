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
    const sqlPath = path.join(process.cwd(), 'supabase', 'migrations', '20260501001000_integration_hub_foundation.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    const client = new Client({ connectionString: getConnectionString(), ssl: { rejectUnauthorized: false } });
    await client.connect();
    try {
        await client.query(sql);
        const result = await client.query(`
            select table_name
            from information_schema.tables
            where table_schema = 'public'
              and table_name in ('integrations', 'integration_runs')
            order by table_name;
        `);
        console.log('Applied integration migration. Tables:', result.rows.map(row => row.table_name).join(', '));
    } finally {
        await client.end();
    }
}

main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
});
