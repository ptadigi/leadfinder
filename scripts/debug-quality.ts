import 'dotenv/config';
import { Client } from 'pg';
import { analyzeLeadQuality } from '../src/utils/lead-quality';
import { Lead } from '../src/models/lead';

async function main() {
    const password = process.env.SUPABASE_DB_PASSWORD;
    const url = process.env.SUPABASE_URL;
    if (!password || !url) throw new Error('Missing SUPABASE_DB_PASSWORD or SUPABASE_URL');
    const ref = new URL(url).hostname.split('.')[0];
    const connectionString = `postgresql://postgres:${encodeURIComponent(password)}@db.${ref}.supabase.co:5432/postgres`;
    const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });
    await client.connect();
    const result = await client.query('select * from public.leads order by created_at desc limit 5');
    for (const row of result.rows) {
        const quality = analyzeLeadQuality(row as Lead);
        console.log(JSON.stringify({
            id: row.id,
            name: row.name,
            phone: row.phone,
            category: row.category,
            db_score: row.quality_score,
            computed_score: quality.score,
            computed_label: quality.label,
            phoneType: quality.phoneType,
            phoneStatus: quality.phoneStatus,
            emailStatus: quality.emailStatus,
            breakdown: quality.breakdown,
        }, null, 2));
    }
    await client.end();
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
