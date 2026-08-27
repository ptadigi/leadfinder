// Test Rate Limiting + API Key creation via Supabase
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY,
    { auth: { persistSession: false } }
);

async function main() {
    console.log('===== Phase 4: Rate Limit Test =====\n');

    // 1. Create API key directly in Supabase
    const key = `sk_test_${Date.now()}`;
    const { data: keyData, error: keyErr } = await supabase.from('api_keys').insert({
        key,
        name: 'test-rate-limit',
        tier: 'free',
        max_concurrent: 1,
        daily_limit: 3,
        requests_today: 0,
        last_reset: new Date().toISOString().split('T')[0],
        is_active: true,
    }).select().single();

    if (keyErr) {
        console.log('❌ Key creation failed:', keyErr.message);
        return;
    }
    console.log('✅ API Key created:', key);
    console.log('   Tier:', keyData.tier, '| Daily limit:', keyData.daily_limit);

    // 2. Test API calls with rate limit headers
    const BASE = 'http://localhost:3456/api/v1';

    for (let i = 1; i <= 5; i++) {
        try {
            const res = await fetch(`${BASE}/stats`, {
                headers: { 'Authorization': `Bearer ${key}` },
            });

            const headers = {
                tier: res.headers.get('x-ratelimit-tier'),
                limit: res.headers.get('x-ratelimit-limit'),
                remaining: res.headers.get('x-ratelimit-remaining'),
                reset: res.headers.get('x-ratelimit-reset'),
            };

            if (res.ok) {
                console.log(`\n✅ Request ${i}: ${res.status} OK`);
                console.log(`   X-RateLimit: tier=${headers.tier}, limit=${headers.limit}, remaining=${headers.remaining}`);
            } else {
                const body = await res.json();
                console.log(`\n🚫 Request ${i}: ${res.status} BLOCKED`);
                console.log(`   X-RateLimit: tier=${headers.tier}, limit=${headers.limit}, remaining=${headers.remaining}`);
                console.log(`   Error: ${body.error?.code} — ${body.error?.message}`);
                if (body.error?.upgradeTip) console.log(`   💡 ${body.error.upgradeTip}`);
            }
        } catch (e) {
            console.log(`❌ Request ${i} failed:`, e.message);
        }
    }

    // 3. Test concurrent job limit
    console.log('\n\n===== Concurrent Job Limit Test =====\n');
    try {
        const res = await fetch(`${BASE}/scrape`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${key}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ keyword: 'test', location: 'test' }),
        });

        const headers = {
            concLimit: res.headers.get('x-concurrent-limit'),
            concRunning: res.headers.get('x-concurrent-running'),
        };

        if (res.ok) {
            console.log('✅ Job creation:', res.status);
        } else {
            const body = await res.json();
            console.log('🚫 Job creation:', res.status, body.error?.code);
            console.log('   Message:', body.error?.message);
        }
        console.log(`   X-Concurrent: limit=${headers.concLimit}, running=${headers.concRunning}`);
    } catch (e) {
        console.log('❌ Concurrent test failed:', e.message);
    }

    // 4. Cleanup
    await supabase.from('api_keys').delete().eq('key', key);
    console.log('\n✅ Cleanup: test key deleted');
    console.log('\n===== Test Complete =====');
}

main().catch(e => console.error('Fatal:', e));
