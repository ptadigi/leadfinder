-- Search Coverage Engine foundation: resumable per-query task/yield tracking.
CREATE TABLE IF NOT EXISTS public.search_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id TEXT NOT NULL REFERENCES public.scrape_jobs(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id),
    keyword TEXT NOT NULL,
    location TEXT NOT NULL,
    normalized_location TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'exact',
    priority INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed', 'skipped')),
    raw_count INTEGER NOT NULL DEFAULT 0,
    unique_count INTEGER NOT NULL DEFAULT 0,
    duplicate_count INTEGER NOT NULL DEFAULT 0,
    with_phone INTEGER NOT NULL DEFAULT 0,
    with_email INTEGER NOT NULL DEFAULT 0,
    error_message TEXT,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (job_id, normalized_location)
);

CREATE TABLE IF NOT EXISTS public.coverage_events (
    id BIGSERIAL PRIMARY KEY,
    job_id TEXT NOT NULL REFERENCES public.scrape_jobs(id) ON DELETE CASCADE,
    search_task_id UUID REFERENCES public.search_tasks(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL,
    message TEXT,
    data JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_search_tasks_job_status ON public.search_tasks(job_id, status);
CREATE INDEX IF NOT EXISTS idx_search_tasks_job_priority ON public.search_tasks(job_id, priority DESC, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_search_tasks_user_id ON public.search_tasks(user_id);
CREATE INDEX IF NOT EXISTS idx_coverage_events_job_time ON public.coverage_events(job_id, created_at DESC);

ALTER TABLE public.search_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coverage_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "search_tasks_select_own" ON public.search_tasks;
CREATE POLICY "search_tasks_select_own" ON public.search_tasks
    FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "coverage_events_select_own" ON public.coverage_events;
CREATE POLICY "coverage_events_select_own" ON public.coverage_events
    FOR SELECT TO authenticated USING (
        EXISTS (
            SELECT 1 FROM public.scrape_jobs j
            WHERE j.id = coverage_events.job_id
              AND j.user_id = (SELECT auth.uid())
        )
    );

GRANT ALL ON public.search_tasks TO service_role;
GRANT ALL ON public.coverage_events TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.coverage_events_id_seq TO service_role;
