/**
 * Auto-run Supabase Migration — dùng service_role JWT key
 * npx ts-node supabase/run-migration.ts
 */
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

const url = process.env.SUPABASE_URL!;
const serviceKey = process.env.SUPABASE_SERVICE_KEY!;

const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
});

async function run() {
    console.log('========================================');
    console.log('🔄 Supabase Migration — Service Role');
    console.log('========================================\n');

    // Test connection
    const { data, error } = await supabase.from('leads').select('id').limit(1);
    if (error) {
        console.log('❌ Connection failed:', error.message);
        process.exit(1);
    }
    console.log('✅ Connected to Supabase\n');

    // Read migration SQL
    const sqlFile = fs.readFileSync(path.join(__dirname, 'migration_auth.sql'), 'utf-8');

    // Execute via Supabase SQL API (rpc)
    // Supabase doesn't have a direct SQL endpoint in JS SDK
    // But we can use the pg-meta REST endpoint
    console.log('Running migration via SQL API...');

    const pgRes = await fetch(`${url}/pg/query`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'apikey': serviceKey,
            'Authorization': `Bearer ${serviceKey}`,
        },
        body: JSON.stringify({ query: sqlFile }),
    });

    if (pgRes.ok) {
        const result = await pgRes.json();
        console.log('✅ Migration executed!');
    } else {
        const errText = await pgRes.text();
        console.log(`Status: ${pgRes.status}`);
        console.log('Response:', errText.substring(0, 500));

        if (pgRes.status === 404) {
            console.log('\npg/query not available. Trying statement-by-statement...');
            await runStatements(sqlFile);
        }
    }

    // Verify
    console.log('\n=== Verification ===');
    await checkTable('profiles');
    await checkTable('api_keys');
    await checkColumn('leads', 'user_id');
    await checkColumn('scrape_jobs', 'user_id');
}

async function checkTable(name: string) {
    const { data, error } = await supabase.from(name).select('*', { count: 'exact', head: true });
    if (error) {
        console.log(`❌ ${name}: ${error.message}`);
    } else {
        console.log(`✅ ${name}: exists`);
    }
}

async function checkColumn(table: string, col: string) {
    const { error } = await supabase.from(table).select(col).limit(1);
    if (error) {
        console.log(`❌ ${table}.${col}: ${error.message}`);
    } else {
        console.log(`✅ ${table}.${col}: exists`);
    }
}

async function runStatements(sql: string) {
    // Split SQL into individual statements and run each
    const statements = sql
        .split(/;\s*$/m)
        .map(s => s.trim())
        .filter(s => s.length > 10 && !s.startsWith('--'));

    console.log(`Found ${statements.length} statements\n`);

    for (let i = 0; i < statements.length; i++) {
        const stmt = statements[i] + ';';
        const preview = stmt.substring(0, 60).replace(/\n/g, ' ');

        try {
            const res = await fetch(`${url}/pg/query`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': serviceKey,
                    'Authorization': `Bearer ${serviceKey}`,
                },
                body: JSON.stringify({ query: stmt }),
            });

            if (res.ok) {
                console.log(`✅ [${i + 1}] ${preview}...`);
            } else {
                const err = await res.text();
                console.log(`⚠️ [${i + 1}] ${preview}... → ${err.substring(0, 100)}`);
            }
        } catch (e: any) {
            console.log(`❌ [${i + 1}] ${preview}... → ${e.message}`);
        }
    }
}

run().catch(console.error);
