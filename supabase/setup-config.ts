import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
);

async function setup() {
    // Try creating table via REST (Supabase doesn't support DDL via client)
    // First check if table exists
    const { error: checkErr } = await supabase.from('system_config').select('key').limit(1);

    if (checkErr?.code === '42P01') {
        console.log('❌ Table system_config does not exist!');
        console.log('Please run this SQL in Supabase Dashboard → SQL Editor:\n');
        console.log(`
CREATE TABLE IF NOT EXISTS system_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Allow service role full access
ALTER TABLE system_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_all" ON system_config FOR ALL USING (true) WITH CHECK (true);
        `);
        process.exit(1);
    }

    console.log('✅ Table system_config exists');

    // Seed plan config
    const planConfig = {
        free: { price: 0, daily_jobs: 3, concurrent_jobs: 1, max_leads: 100, features: ['Export Excel'] },
        pro: { price: 199000, daily_jobs: 50, concurrent_jobs: 5, max_leads: 10000, features: ['Export Excel', 'API access'] },
        business: { price: 499000, daily_jobs: 500, concurrent_jobs: 20, max_leads: -1, features: ['Export Excel', 'Priority support'] },
    };

    const { error } = await supabase.from('system_config').upsert([
        { key: 'plan_config', value: JSON.stringify(planConfig) },
        { key: 'sepay_merchant_id', value: '' },
        { key: 'sepay_secret_key', value: '' },
        { key: 'sepay_env', value: 'sandbox' },
    ], { onConflict: 'key' });

    if (error) {
        console.log('Error seeding:', error.message);
    } else {
        console.log('✅ Plan config + SePay config seeded');
    }

    process.exit(0);
}

setup();
