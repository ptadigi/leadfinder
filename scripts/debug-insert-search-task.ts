import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

async function main() {
    const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!, { auth: { persistSession: false } });
    const { data, error } = await supabase.from('search_tasks').insert({
        job_id: '6bbad963-16f4-4fad-88e9-c6419a88cd7d',
        keyword: 'test',
        location: 'test',
        normalized_location: `test-manual-${Date.now()}`,
        source: 'manual',
        priority: 1,
    }).select('id').maybeSingle();
    console.log(JSON.stringify({ data, error }, null, 2));
}

main().catch(error => {
    console.error(error);
    process.exit(1);
});
