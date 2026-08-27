-- =================================================================
-- Atomic job claiming function to prevent race conditions
--
-- Uses FOR UPDATE SKIP LOCKED so concurrent workers never block each
-- other and never claim the same row twice.  The UPDATE + RETURNING
-- is a single statement, making the select-and-mark operation fully
-- atomic at the database level.
--
-- Column names match public.scrape_jobs schema:
--   worker_id   TEXT       — which worker owns the job
--   claimed_at  TIMESTAMPTZ — when the job was claimed
--   started_at  TIMESTAMPTZ — when processing began
--
-- Priority ordering: lower priority value = higher urgency (ASC),
-- then FIFO within the same priority (created_at ASC).
-- =================================================================

CREATE OR REPLACE FUNCTION public.claim_next_job(p_worker_id TEXT)
RETURNS SETOF public.scrape_jobs
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.scrape_jobs
  SET
    status       = 'running',
    worker_id    = p_worker_id,
    claimed_at   = NOW(),
    started_at   = NOW(),
    last_heartbeat = (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
  WHERE id = (
    SELECT id
    FROM public.scrape_jobs
    WHERE status = 'pending'
    ORDER BY priority ASC, created_at ASC
    LIMIT 1
    FOR UPDATE SKIP LOCKED   -- skip rows locked by other workers
  )
  RETURNING *;
$$;

-- Allow the service_role (used by the worker process) to execute this function
GRANT EXECUTE ON FUNCTION public.claim_next_job(TEXT) TO service_role;
