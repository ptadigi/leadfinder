-- Fix claim_next_job RPC returning a single all-null row when no queued job exists.
-- RETURNS SETOF + RETURN QUERY makes Supabase maybeSingle() receive zero rows instead of a null composite.
DROP FUNCTION IF EXISTS public.claim_next_job(TEXT);

CREATE FUNCTION public.claim_next_job(p_worker_id TEXT)
RETURNS SETOF public.scrape_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_worker_version TEXT;
BEGIN
    v_worker_version := NULLIF(regexp_replace(p_worker_id, '^worker-([^-]+-[^-]+)-.*$', '\1'), p_worker_id);

    RETURN QUERY
    UPDATE public.scrape_jobs
    SET status = 'running',
        worker_id = p_worker_id,
        claimed_at = NOW(),
        started_at = COALESCE(started_at, NOW()),
        last_heartbeat = (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
    WHERE id = (
        SELECT id
        FROM public.scrape_jobs
        WHERE status = 'queued'
          AND (required_worker_version IS NULL OR required_worker_version = v_worker_version)
          AND id IS NOT NULL
          AND keyword IS NOT NULL
          AND location IS NOT NULL
          AND limit_count IS NOT NULL
        ORDER BY priority ASC, created_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT 1
    )
    RETURNING *;
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_next_job(TEXT) TO service_role;
