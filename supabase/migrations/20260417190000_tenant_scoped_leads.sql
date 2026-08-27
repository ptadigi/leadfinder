-- =================================================================
-- Tenant-scoped lead uniqueness
--
-- Leads belong to a single authenticated user. The same Google place
-- can be collected by multiple users without moving ownership between
-- accounts.
-- =================================================================

ALTER TABLE public.leads
    DROP CONSTRAINT IF EXISTS leads_google_place_id_key;

DROP INDEX IF EXISTS public.idx_leads_google_place;
DROP INDEX IF EXISTS public.idx_leads_google_place_id;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'leads_user_place_unique'
          AND conrelid = 'public.leads'::regclass
    ) THEN
        ALTER TABLE public.leads
            ADD CONSTRAINT leads_user_place_unique UNIQUE (user_id, google_place_id);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_leads_user_google_place
    ON public.leads(user_id, google_place_id);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.leads
        WHERE user_id IS NULL
        LIMIT 1
    ) THEN
        ALTER TABLE public.leads
            ALTER COLUMN user_id SET NOT NULL;
    END IF;
END $$;
