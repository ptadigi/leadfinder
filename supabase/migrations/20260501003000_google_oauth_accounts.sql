-- Google OAuth account storage for Integration Hub.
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

CREATE INDEX IF NOT EXISTS idx_integration_accounts_user_provider
    ON public.integration_accounts(user_id, provider);

ALTER TABLE public.integration_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "integration_accounts_select_own" ON public.integration_accounts;
CREATE POLICY "integration_accounts_select_own" ON public.integration_accounts
    FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

GRANT ALL ON public.integration_accounts TO service_role;
