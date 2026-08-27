import 'dotenv/config';
import { Client } from 'pg';

function getConnectionString(): string {
    const directUrl = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
    if (directUrl) return directUrl;

    const supabaseUrl = process.env.SUPABASE_URL;
    const password = process.env.SUPABASE_DB_PASSWORD;
    if (!supabaseUrl || !password) {
        throw new Error('Set DATABASE_URL, SUPABASE_DB_URL, or SUPABASE_DB_PASSWORD to run repair directly.');
    }

    const ref = new URL(supabaseUrl).hostname.split('.')[0];
    return `postgresql://postgres:${encodeURIComponent(password)}@db.${ref}.supabase.co:5432/postgres`;
}

const apply = process.argv.includes('--apply');
const staleMinutes = Number(process.env.REPAIR_STALE_MINUTES || 10);
const taskLeaseGraceMinutes = Number(process.env.REPAIR_TASK_LEASE_GRACE_MINUTES || 2);

async function main() {
    const client = new Client({ connectionString: getConnectionString(), ssl: { rejectUnauthorized: false } });
    await client.connect();

    try {
        await client.query('BEGIN');

        const staleRunning = await client.query(`
            select id, keyword, location, status, leads_found, limit_count, worker_id, last_heartbeat
            from public.scrape_jobs
            where status = 'running'
              and (
                  last_heartbeat is null
                  or to_timestamp(last_heartbeat / 1000.0) < now() - ($1::int * interval '1 minute')
              )
            order by created_at asc
            limit 100;
        `, [staleMinutes]);

        const fakeCompleted = await client.query(`
            select id, keyword, location, status, leads_found, total_found, limit_count, progress
            from public.scrape_jobs
            where status = 'completed'
              and (
                  coalesce(leads_found, total_found, 0) < limit_count
                  or coalesce(leads_found, total_found, 0) = 0
              )
            order by completed_at desc nulls last, created_at desc
            limit 100;
        `);

        const invalidRunning = await client.query(`
            select id, keyword, location, status, limit_count
            from public.scrape_jobs
            where status in ('queued', 'running')
              and (id is null or keyword is null or location is null or limit_count is null or limit_count <= 0)
            limit 100;
        `);

        const expiredTasks = await client.query(`
            select id, job_id, keyword, location, status, leased_by, lease_expires_at, attempt_count
            from public.search_tasks
            where status = 'running'
              and lease_expires_at is not null
              and lease_expires_at < now() - ($1::int * interval '1 minute')
            order by lease_expires_at asc
            limit 200;
        `, [taskLeaseGraceMinutes]);

        console.log(JSON.stringify({
            mode: apply ? 'apply' : 'dry-run',
            staleMinutes,
            taskLeaseGraceMinutes,
            counts: {
                staleRunningJobs: staleRunning.rowCount,
                fakeCompletedJobs: fakeCompleted.rowCount,
                invalidRunningJobs: invalidRunning.rowCount,
                expiredRunningTasks: expiredTasks.rowCount,
            },
            samples: {
                staleRunningJobs: staleRunning.rows.slice(0, 10),
                fakeCompletedJobs: fakeCompleted.rows.slice(0, 10),
                invalidRunningJobs: invalidRunning.rows.slice(0, 10),
                expiredRunningTasks: expiredTasks.rows.slice(0, 10),
            },
        }, null, 2));

        if (apply) {
            const repairStale = await client.query(`
                update public.scrape_jobs
                set status = 'queued',
                    worker_id = null,
                    claimed_at = null,
                    error_message = coalesce(error_message, 'Job được đưa lại hàng đợi do worker stale heartbeat'),
                    last_heartbeat = null
                where status = 'running'
                  and (
                      last_heartbeat is null
                      or to_timestamp(last_heartbeat / 1000.0) < now() - ($1::int * interval '1 minute')
                  );
            `, [staleMinutes]);

            const repairCompleted = await client.query(`
                update public.scrape_jobs
                set status = case when coalesce(leads_found, total_found, 0) > 0 then 'interrupted' else 'failed' end,
                    progress = least(coalesce(progress, 0), 95),
                    error_message = coalesce(error_message, 'Repair: job từng được completed nhưng chưa đạt target hoặc không có lead'),
                    completed_at = coalesce(completed_at, now())
                where status = 'completed'
                  and (
                      coalesce(leads_found, total_found, 0) < limit_count
                      or coalesce(leads_found, total_found, 0) = 0
                  );
            `);

            const repairInvalid = await client.query(`
                update public.scrape_jobs
                set status = 'failed',
                    error_message = coalesce(error_message, 'Repair: job payload không hợp lệ'),
                    completed_at = coalesce(completed_at, now())
                where status in ('queued', 'running')
                  and (keyword is null or location is null or limit_count is null or limit_count <= 0);
            `);

            const repairTasks = await client.query(`
                update public.search_tasks
                set status = case when attempt_count >= 3 then 'failed' else 'pending' end,
                    leased_by = null,
                    lease_expires_at = null,
                    error_message = case when attempt_count >= 3 then coalesce(error_message, 'Task hết lease và quá số lần retry') else error_message end,
                    updated_at = now()
                where status = 'running'
                  and lease_expires_at is not null
                  and lease_expires_at < now() - ($1::int * interval '1 minute');
            `, [taskLeaseGraceMinutes]);

            console.log(JSON.stringify({
                repaired: {
                    staleRunningJobs: repairStale.rowCount,
                    fakeCompletedJobs: repairCompleted.rowCount,
                    invalidRunningJobs: repairInvalid.rowCount,
                    expiredRunningTasks: repairTasks.rowCount,
                },
            }, null, 2));
            await client.query('COMMIT');
        } else {
            await client.query('ROLLBACK');
            console.log('Dry-run only. Re-run with --apply to repair.');
        }
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        await client.end();
    }
}

main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
});
