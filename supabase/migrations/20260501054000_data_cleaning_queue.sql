-- Data Cleaning Queue: normalize leads, auto-merge high confidence duplicates, and track job-level reports.
CREATE TABLE IF NOT EXISTS public.data_cleaning_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    job_id TEXT REFERENCES public.scrape_jobs(id) ON DELETE CASCADE,
    task_type TEXT NOT NULL DEFAULT 'job_cleanup' CHECK (task_type IN ('job_cleanup','lead_cleanup','thumbnail_refresh')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','running','completed','failed','skipped')),
    priority INTEGER NOT NULL DEFAULT 5,
    attempt_count INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 3,
    leased_by TEXT,
    lease_expires_at TIMESTAMPTZ,
    error_message TEXT,
    result_summary JSONB NOT NULL DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    UNIQUE (job_id, task_type)
);

CREATE INDEX IF NOT EXISTS idx_data_cleaning_tasks_claim
    ON public.data_cleaning_tasks (status, priority DESC, created_at ASC)
    WHERE status IN ('pending','failed');

ALTER TABLE public.data_cleaning_tasks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view own data cleaning tasks" ON public.data_cleaning_tasks;
CREATE POLICY "Users can view own data cleaning tasks" ON public.data_cleaning_tasks
    FOR SELECT USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.claim_next_data_cleaning_task(
    p_worker_id TEXT,
    p_lease_seconds INTEGER DEFAULT 300,
    p_max_attempts INTEGER DEFAULT 3
)
RETURNS SETOF public.data_cleaning_tasks
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    WITH next_task AS (
        SELECT id
        FROM public.data_cleaning_tasks
        WHERE (
            status = 'pending'
            OR (status = 'failed' AND attempt_count < p_max_attempts)
            OR (status = 'running' AND lease_expires_at < NOW())
        )
        ORDER BY priority DESC, created_at ASC
        LIMIT 1
        FOR UPDATE SKIP LOCKED
    )
    UPDATE public.data_cleaning_tasks t
    SET status = 'running',
        leased_by = p_worker_id,
        lease_expires_at = NOW() + make_interval(secs => p_lease_seconds),
        attempt_count = t.attempt_count + 1,
        error_message = NULL,
        updated_at = NOW()
    FROM next_task
    WHERE t.id = next_task.id
    RETURNING t.*;
END;
$$;
