-- Integration retry queue fields.
ALTER TABLE public.integration_runs
    ADD COLUMN IF NOT EXISTS attempt_count INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS max_attempts INTEGER NOT NULL DEFAULT 3,
    ADD COLUMN IF NOT EXISTS next_retry_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS payload_summary JSONB NOT NULL DEFAULT '{}'::JSONB;

ALTER TABLE public.integration_runs
    DROP CONSTRAINT IF EXISTS integration_runs_status_check;

ALTER TABLE public.integration_runs
    ADD CONSTRAINT integration_runs_status_check
    CHECK (status IN ('queued','running','completed','failed','retrying'));

CREATE INDEX IF NOT EXISTS idx_integration_runs_retry
    ON public.integration_runs(status, next_retry_at)
    WHERE status IN ('failed', 'retrying');
