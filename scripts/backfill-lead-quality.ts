import 'dotenv/config';
import { Client } from 'pg';
import { Lead } from '../src/models/lead';
import { analyzeLeadQuality } from '../src/utils/lead-quality';

function getConnectionString(): string {
    const directUrl = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
    if (directUrl) return directUrl;

    const supabaseUrl = process.env.SUPABASE_URL;
    const password = process.env.SUPABASE_DB_PASSWORD;
    if (!supabaseUrl || !password) {
        throw new Error('Set DATABASE_URL, SUPABASE_DB_URL, or SUPABASE_DB_PASSWORD.');
    }

    const ref = new URL(supabaseUrl).hostname.split('.')[0];
    return `postgresql://postgres:${encodeURIComponent(password)}@db.${ref}.supabase.co:5432/postgres`;
}

async function main() {
    const client = new Client({ connectionString: getConnectionString(), ssl: { rejectUnauthorized: false } });
    await client.connect();

    try {
        const result = await client.query('select * from public.leads order by id asc');
        let updated = 0;

        for (const row of result.rows) {
            const quality = analyzeLeadQuality(row as Lead);
            await client.query(
                `update public.leads
                 set quality_score = $1,
                     quality_label = $2,
                     phone_type = $3,
                     phone_status = $4,
                     email_status = $5,
                     quality_reasons = $6,
                     quality_breakdown = $7::jsonb
                 where id = $8`,
                [
                    quality.score,
                    quality.label,
                    quality.phoneType,
                    quality.phoneStatus,
                    quality.emailStatus,
                    quality.reasons,
                    JSON.stringify(quality.breakdown),
                    row.id,
                ],
            );
            updated++;
        }

        console.log(`Backfilled lead quality for ${updated} leads.`);
    } finally {
        await client.end();
    }
}

main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
});
