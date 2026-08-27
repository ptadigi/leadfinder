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
    const sqlPath = path.join(process.cwd(), 'supabase', 'migrations', '20260430203000_add_lead_quality_columns.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    const client = new Client({ connectionString: getConnectionString(), ssl: { rejectUnauthorized: false } });

    await client.connect();
    try {
        await client.query(sql);
        const result = await client.query(`
            select column_name
            from information_schema.columns
            where table_schema = 'public'
              and table_name = 'leads'
              and column_name in ('quality_score', 'quality_label', 'phone_type', 'phone_status', 'email_status', 'quality_reasons', 'quality_breakdown')
            order by column_name;
        `);
        console.log('Applied quality migration. Columns:', result.rows.map(row => row.column_name).join(', '));
    } finally {
        await client.end();
    }
}

main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
});
