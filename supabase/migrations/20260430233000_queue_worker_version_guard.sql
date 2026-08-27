-- Guard new Coverage Engine jobs from stale workers.
-- New jobs are queued and require a coverage-v1 worker before they can be claimed.
ALTER TABLE public.scrape_jobs
    ADD COLUMN IF NOT EXISTS required_worker_version TEXT;

ALTER TABLE public.scrape_jobs
    DROP CONSTRAINT IF EXISTS scrape_jobs_status_check;

ALTER TABLE public.scrape_jobs
    ADD CONSTRAINT scrape_jobs_status_check
    CHECK (status IN ('queued','pending','running','paused','completed','failed','cancelled','interrupted'));

CREATE INDEX IF NOT EXISTS idx_scrape_jobs_queue_version
    ON public.scrape_jobs(status, required_worker_version, priority, created_at);

DROP FUNCTION IF EXISTS public.claim_next_job(TEXT);

CREATE FUNCTION public.claim_next_job(p_worker_id TEXT)
RETURNS public.scrape_jobs
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_worker_version TEXT;
    v_job public.scrape_jobs;
BEGIN
    v_worker_version := NULLIF(regexp_replace(p_worker_id, '^worker-([^-]+-[^-]+)-.*$', '\1'), p_worker_id);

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
        ORDER BY priority ASC, created_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT 1
    )
    RETURNING * INTO v_job;

    RETURN v_job;
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_next_job(TEXT) TO service_role;
