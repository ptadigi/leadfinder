-- Resumable Search Coverage task queue: task leases let jobs resume branch-by-branch.
ALTER TABLE public.search_tasks
    ADD COLUMN IF NOT EXISTS leased_by TEXT,
    ADD COLUMN IF NOT EXISTS lease_expires_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS attempt_count INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_search_tasks_claimable
    ON public.search_tasks(job_id, status, priority DESC, created_at ASC)
    WHERE status IN ('pending', 'failed', 'running');

CREATE OR REPLACE FUNCTION public.claim_next_search_task(
    p_job_id TEXT,
    p_worker_id TEXT,
    p_lease_seconds INTEGER DEFAULT 900,
    p_max_attempts INTEGER DEFAULT 3
)
RETURNS SETOF public.search_tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    WITH next_task AS (
        SELECT id
        FROM public.search_tasks
        WHERE job_id = p_job_id
          AND (
              status = 'pending'
              OR (status = 'failed' AND attempt_count < p_max_attempts)
              OR (status = 'running' AND lease_expires_at < NOW())
          )
        ORDER BY priority DESC, created_at ASC
        LIMIT 1
        FOR UPDATE SKIP LOCKED
    )
    UPDATE public.search_tasks st
    SET status = 'running',
        leased_by = p_worker_id,
        lease_expires_at = NOW() + make_interval(secs => p_lease_seconds),
        attempt_count = CASE WHEN st.status = 'running' THEN st.attempt_count ELSE st.attempt_count + 1 END,
        started_at = COALESCE(st.started_at, NOW()),
        updated_at = NOW(),
        error_message = NULL
    FROM next_task
    WHERE st.id = next_task.id
    RETURNING st.*;
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_next_search_task(TEXT, TEXT, INTEGER, INTEGER) TO service_role;
