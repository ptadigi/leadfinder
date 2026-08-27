-- =================================================================
-- Lead Hunter — Full Supabase Schema (từ đầu)
-- Tạo tất cả tables: leads, scrape_jobs, profiles, api_keys
-- + RLS + Triggers + Indexes
-- =================================================================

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
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending','running','paused','completed','failed','cancelled','interrupted')),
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
    user_id UUID REFERENCES auth.users(id)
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

-- Auto-create profile on signup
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
    );
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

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

-- ==================== RLS POLICIES ====================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scrape_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;

-- Profiles
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles
    FOR SELECT TO authenticated USING (id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
    FOR UPDATE TO authenticated USING (id = (SELECT auth.uid()));

-- Leads
DROP POLICY IF EXISTS "leads_select_own" ON public.leads;
CREATE POLICY "leads_select_own" ON public.leads
    FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "leads_insert_own" ON public.leads;
CREATE POLICY "leads_insert_own" ON public.leads
    FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));

-- Jobs
DROP POLICY IF EXISTS "jobs_select_own" ON public.scrape_jobs;
CREATE POLICY "jobs_select_own" ON public.scrape_jobs
    FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "jobs_insert_own" ON public.scrape_jobs;
CREATE POLICY "jobs_insert_own" ON public.scrape_jobs
    FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));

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

-- ==================== INDEXES ====================
CREATE INDEX IF NOT EXISTS idx_leads_google_place ON public.leads(google_place_id);
CREATE INDEX IF NOT EXISTS idx_leads_keyword ON public.leads(search_keyword);
CREATE INDEX IF NOT EXISTS idx_leads_user_id ON public.leads(user_id);
CREATE INDEX IF NOT EXISTS idx_leads_job_id ON public.leads(job_id);
CREATE INDEX IF NOT EXISTS idx_jobs_user_id ON public.scrape_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON public.scrape_jobs(status);
CREATE INDEX IF NOT EXISTS idx_apikeys_user_id ON public.api_keys(user_id);
CREATE INDEX IF NOT EXISTS idx_apikeys_key ON public.api_keys(key);

-- ==================== UPDATED_AT TRIGGER ====================
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$ BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;

DROP TRIGGER IF EXISTS leads_updated_at ON public.leads;
CREATE TRIGGER leads_updated_at
    BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at
    BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
