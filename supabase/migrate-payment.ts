import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
);

async function migrate() {
    console.log('Creating orders + system_config tables...');

    // 1. Orders table
    const { error: e1 } = await supabase.rpc('exec_sql', {
        sql: `
            CREATE TABLE IF NOT EXISTS orders (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id UUID REFERENCES auth.users(id),
                plan TEXT NOT NULL,
                amount INTEGER NOT NULL,
                invoice_number TEXT UNIQUE NOT NULL,
                status TEXT DEFAULT 'pending',
                sepay_order_id TEXT,
                payment_method TEXT,
                created_at TIMESTAMPTZ DEFAULT now(),
                paid_at TIMESTAMPTZ
            );
            ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
            CREATE POLICY IF NOT EXISTS "users_own_orders" ON orders FOR SELECT USING (auth.uid() = user_id);
        `
    });
    if (e1) {
        // Fallback: create via client if rpc not available
        console.log('RPC not available, creating via direct insert test...');
        const { error: e1b } = await supabase.from('orders').select('id').limit(1);
        if (e1b?.code === '42P01') {
            console.log('Table orders does not exist. Please run this SQL in Supabase Dashboard:');
            console.log(`
CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id),
    plan TEXT NOT NULL,
    amount INTEGER NOT NULL,
    invoice_number TEXT UNIQUE NOT NULL,
    status TEXT DEFAULT 'pending',
    sepay_order_id TEXT,
    payment_method TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    paid_at TIMESTAMPTZ
);
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
            `);
        } else {
            console.log('Orders table: OK (already exists)');
        }
    } else {
        console.log('Orders table: OK');
    }

    // 2. System config table (for admin SePay settings)
    const { error: e2 } = await supabase.from('system_config').select('key').limit(1);
    if (e2?.code === '42P01') {
        console.log('Table system_config does not exist. Please run this SQL in Supabase Dashboard:');
        console.log(`
CREATE TABLE IF NOT EXISTS system_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE system_config ENABLE ROW LEVEL SECURITY;

INSERT INTO system_config (key, value) VALUES
    ('sepay_merchant_id', ''),
    ('sepay_secret_key', ''),
    ('sepay_env', 'sandbox')
ON CONFLICT (key) DO NOTHING;
        `);
    } else {
        console.log('System config table: OK');
        // Ensure SePay keys exist
        await supabase.from('system_config').upsert([
            { key: 'sepay_merchant_id', value: '' },
            { key: 'sepay_secret_key', value: '' },
            { key: 'sepay_env', value: 'sandbox' },
        ], { onConflict: 'key', ignoreDuplicates: true });
        console.log('SePay config keys initialized');
    }

    console.log('\\nMigration complete!');
}

migrate().catch(console.error);
