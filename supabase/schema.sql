-- ==============================================================
-- LEAD HUNTER — Database Schema (Chạy 1 lần duy nhất)
-- Hướng dẫn: Copy toàn bộ, paste vào Supabase SQL Editor → Run
--   https://supabase.com → SQL Editor → New query
-- ==============================================================

-- ==================== LEADS TABLE ====================
CREATE TABLE IF NOT EXISTS public.leads (
    id BIGSERIAL PRIMARY KEY,
    google_place_id TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    website TEXT,
    address TEXT,
    rating REAL,
    review_count INTEGER,
    category TEXT,
    thumbnail_url TEXT,
    latitude REAL,
    longitude REAL,
    opening_hours JSONB,
    quality_score INTEGER DEFAULT 0,
    quality_label TEXT DEFAULT 'Low Quality' CHECK (quality_label IN ('Hot Lead', 'Good Lead', 'Need Review', 'Low Quality')),
    phone_type TEXT DEFAULT 'missing' CHECK (phone_type IN ('mobile', 'landline', 'hotline', 'invalid', 'missing')),
    phone_status TEXT DEFAULT 'missing' CHECK (phone_status IN ('valid', 'invalid', 'missing', 'suspicious')),
    email_status TEXT DEFAULT 'missing' CHECK (email_status IN ('valid', 'invalid', 'missing', 'suspicious')),
    quality_reasons TEXT[] DEFAULT ARRAY[]::TEXT[],
    quality_breakdown JSONB DEFAULT '{}'::JSONB,
    search_keyword TEXT NOT NULL,
    search_location TEXT NOT NULL,
    job_id TEXT,
    user_id UUID REFERENCES auth.users(id),
    synced_to_cloud INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==================== SCRAPE JOBS TABLE ====================
CREATE TABLE IF NOT EXISTS public.scrape_jobs (
    id TEXT PRIMARY KEY,
    keyword TEXT NOT NULL,
    location TEXT NOT NULL,
    limit_count INTEGER DEFAULT 20,
    concurrency INTEGER DEFAULT 3,
    status TEXT DEFAULT 'queued' CHECK (status IN ('queued','pending','running','paused','completed','failed','cancelled','interrupted')),
    total_found INTEGER DEFAULT 0,
    with_phone INTEGER DEFAULT 0,
    with_email INTEGER DEFAULT 0,
    error_message TEXT,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    worker_id TEXT,
    progress INTEGER DEFAULT 0,
    leads_found INTEGER DEFAULT 0,
    last_heartbeat BIGINT,
    priority INTEGER DEFAULT 5,
    claimed_at TIMESTAMPTZ,
    user_id UUID REFERENCES auth.users(id),
    required_worker_version TEXT
);

-- ==================== INTEGRATION HUB TABLES ====================
CREATE TABLE IF NOT EXISTS public.integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK (provider IN ('google_sheets','webhook','crm')),
    name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','paused','error')),
    config JSONB NOT NULL DEFAULT '{}'::JSONB,
    last_sync_at TIMESTAMPTZ,
    last_error TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.integration_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK (provider IN ('google')),
    provider_user_id TEXT,
    provider_email TEXT,
    provider_name TEXT,
    avatar_url TEXT,
    access_token_encrypted TEXT,
    refresh_token_encrypted TEXT,
    expires_at TIMESTAMPTZ,
    scopes TEXT[] NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'connected' CHECK (status IN ('connected','revoked','error')),
    last_error TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (user_id, provider)
);

CREATE TABLE IF NOT EXISTS public.integration_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    integration_id UUID NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','completed','failed')),
    preset TEXT NOT NULL DEFAULT 'full',
    lead_count INTEGER NOT NULL DEFAULT 0,
    error_message TEXT,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==================== SEARCH COVERAGE TABLES ====================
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
    leased_by TEXT,
    lease_expires_at TIMESTAMPTZ,
    attempt_count INTEGER NOT NULL DEFAULT 0,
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

-- ==================== PROFILES TABLE ====================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    name TEXT DEFAULT '',
    tier TEXT DEFAULT 'free' CHECK (tier IN ('free','pro','business','admin')),
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==================== API KEYS TABLE ====================
CREATE TABLE IF NOT EXISTS public.api_keys (
    id SERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    key TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    tier TEXT DEFAULT 'free',
    max_concurrent INT DEFAULT 1,
    daily_limit INT DEFAULT 3,
    requests_today INT DEFAULT 0,
    last_reset DATE DEFAULT CURRENT_DATE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==================== ORDERS TABLE ====================
CREATE TABLE IF NOT EXISTS public.orders (
    id SERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    plan TEXT NOT NULL,
    amount INTEGER NOT NULL,
    invoice_number TEXT UNIQUE NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending','paid','failed','refunded')),
    payment_ref TEXT,
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==================== RLS POLICIES ====================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scrape_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.search_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coverage_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Profiles: chỉ xem/sửa của chính mình
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles
    FOR SELECT TO authenticated USING (id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
    FOR UPDATE TO authenticated USING (id = (SELECT auth.uid()));

-- Leads: user xem leads của mình; service_role xem tất
DROP POLICY IF EXISTS "leads_select_own" ON public.leads;
CREATE POLICY "leads_select_own" ON public.leads
    FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "leads_insert_own" ON public.leads;
CREATE POLICY "leads_insert_own" ON public.leads
    FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "leads_update_own" ON public.leads;
CREATE POLICY "leads_update_own" ON public.leads
    FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "leads_delete_own" ON public.leads;
CREATE POLICY "leads_delete_own" ON public.leads
    FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

-- Jobs
DROP POLICY IF EXISTS "jobs_select_own" ON public.scrape_jobs;
CREATE POLICY "jobs_select_own" ON public.scrape_jobs
    FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "jobs_insert_own" ON public.scrape_jobs;
CREATE POLICY "jobs_insert_own" ON public.scrape_jobs
    FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "jobs_update_own" ON public.scrape_jobs;
CREATE POLICY "jobs_update_own" ON public.scrape_jobs
    FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "jobs_delete_own" ON public.scrape_jobs;
CREATE POLICY "jobs_delete_own" ON public.scrape_jobs
    FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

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

-- API Keys
DROP POLICY IF EXISTS "apikeys_select_own" ON public.api_keys;
CREATE POLICY "apikeys_select_own" ON public.api_keys
    FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "apikeys_insert_own" ON public.api_keys;
CREATE POLICY "apikeys_insert_own" ON public.api_keys
    FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "apikeys_delete_own" ON public.api_keys;
CREATE POLICY "apikeys_delete_own" ON public.api_keys
    FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

-- Orders
DROP POLICY IF EXISTS "orders_select_own" ON public.orders;
CREATE POLICY "orders_select_own" ON public.orders
    FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "orders_insert_own" ON public.orders;
CREATE POLICY "orders_insert_own" ON public.orders
    FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));

-- ==================== AUTO-CREATE PROFILE ON SIGNUP ====================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.profiles (id, email, name, avatar_url)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
        COALESCE(NEW.raw_user_meta_data->>'avatar_url', '')
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==================== AUTO-UPDATE updated_at ====================
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$ BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;

DROP TRIGGER IF EXISTS leads_updated_at ON public.leads;
CREATE TRIGGER leads_updated_at
    BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at
    BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ==================== INDEXES ====================
CREATE INDEX IF NOT EXISTS idx_leads_google_place ON public.leads(google_place_id);
CREATE INDEX IF NOT EXISTS idx_leads_keyword ON public.leads(search_keyword);
CREATE INDEX IF NOT EXISTS idx_leads_user_id ON public.leads(user_id);
CREATE INDEX IF NOT EXISTS idx_leads_job_id ON public.leads(job_id);
CREATE INDEX IF NOT EXISTS idx_leads_quality_score ON public.leads(user_id, quality_score DESC);
CREATE INDEX IF NOT EXISTS idx_leads_quality_label ON public.leads(user_id, quality_label);
CREATE INDEX IF NOT EXISTS idx_leads_phone_type ON public.leads(user_id, phone_type);
CREATE INDEX IF NOT EXISTS idx_leads_email_status ON public.leads(user_id, email_status);
CREATE INDEX IF NOT EXISTS idx_jobs_user_id ON public.scrape_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON public.scrape_jobs(status);
CREATE INDEX IF NOT EXISTS idx_search_tasks_job_status ON public.search_tasks(job_id, status);
CREATE INDEX IF NOT EXISTS idx_search_tasks_job_priority ON public.search_tasks(job_id, priority DESC, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_search_tasks_claimable ON public.search_tasks(job_id, status, priority DESC, created_at ASC) WHERE status IN ('pending', 'failed', 'running');
CREATE INDEX IF NOT EXISTS idx_search_tasks_user_id ON public.search_tasks(user_id);
CREATE INDEX IF NOT EXISTS idx_coverage_events_job_time ON public.coverage_events(job_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_apikeys_key ON public.api_keys(key);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_invoice ON public.orders(invoice_number);

-- ==================== SERVICE ROLE BYPASS (BẮT BUỘC) ====================
-- Cho phép server backend (service_role key) đọc/ghi tất cả bảng
-- Cần thiết để Worker process có thể lưu leads
GRANT ALL ON public.leads TO service_role;
GRANT ALL ON public.scrape_jobs TO service_role;
GRANT ALL ON public.profiles TO service_role;
GRANT ALL ON public.api_keys TO service_role;
GRANT ALL ON public.orders TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- ==============================================================
-- XONG! Kết quả kỳ vọng: 5 tables được tạo thành công
-- leads | scrape_jobs | profiles | api_keys | orders
-- ==============================================================
