import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { encryptToken } from '../src/utils/token-crypto';
import { config } from '../src/config';

const SECRET_KEYS = ['apiKey', 'clientSecret', 'webhookUrl'];

function encryptConfig(rawConfig: any = {}): { config: any; changed: boolean } {
    const next = { ...rawConfig };
    let changed = false;
    for (const key of SECRET_KEYS) {
        const value = next[key];
        if (typeof value === 'string' && value && value !== '********' && !value.startsWith('enc:')) {
            next[key] = `enc:${encryptToken(value, config.google.tokenEncryptionKey)}`;
            changed = true;
        }
    }
    return { config: next, changed };
}

async function main() {
    if (!config.supabase.url || !config.supabase.serviceKey) throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_KEY');
    if (!config.google.tokenEncryptionKey) throw new Error('Missing TOKEN_ENCRYPTION_KEY or SUPABASE_SERVICE_KEY fallback');

    const client = createClient(config.supabase.url, config.supabase.serviceKey, { auth: { persistSession: false } });
    const { data, error } = await client.from('integrations').select('id,config');
    if (error) throw error;

    let updated = 0;
    for (const row of data || []) {
        const result = encryptConfig(row.config || {});
        if (!result.changed) continue;
        const { error: updateError } = await client.from('integrations').update({
            config: result.config,
            updated_at: new Date().toISOString(),
        }).eq('id', row.id);
        if (updateError) throw updateError;
        updated += 1;
    }

    console.log(`Backfilled encrypted integration secrets for ${updated} integration(s).`);
}

main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
});
