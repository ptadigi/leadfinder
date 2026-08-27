-- Worker heartbeat registry for production queue visibility.
CREATE TABLE IF NOT EXISTS public.worker_heartbeats (
    worker_id TEXT PRIMARY KEY,
    version TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'online' CHECK (status IN ('online', 'shutting_down', 'offline')),
    active_jobs INTEGER NOT NULL DEFAULT 0,
    max_concurrent INTEGER NOT NULL DEFAULT 0,
    browser_slots INTEGER NOT NULL DEFAULT 0,
    has_available_slot BOOLEAN NOT NULL DEFAULT TRUE,
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_worker_heartbeats_last_seen
    ON public.worker_heartbeats(last_seen_at DESC);

ALTER TABLE public.worker_heartbeats ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "worker_heartbeats_select_authenticated" ON public.worker_heartbeats;
CREATE POLICY "worker_heartbeats_select_authenticated" ON public.worker_heartbeats
    FOR SELECT TO authenticated USING (true);

GRANT ALL ON public.worker_heartbeats TO service_role;
