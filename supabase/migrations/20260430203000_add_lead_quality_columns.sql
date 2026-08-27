-- Store computed lead quality fields for fast filtering/sorting in production.
ALTER TABLE public.leads
    ADD COLUMN IF NOT EXISTS quality_score INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS quality_label TEXT DEFAULT 'Low Quality' CHECK (quality_label IN ('Hot Lead', 'Good Lead', 'Need Review', 'Low Quality')),
    ADD COLUMN IF NOT EXISTS phone_type TEXT DEFAULT 'missing' CHECK (phone_type IN ('mobile', 'landline', 'hotline', 'invalid', 'missing')),
    ADD COLUMN IF NOT EXISTS phone_status TEXT DEFAULT 'missing' CHECK (phone_status IN ('valid', 'invalid', 'missing', 'suspicious')),
    ADD COLUMN IF NOT EXISTS email_status TEXT DEFAULT 'missing' CHECK (email_status IN ('valid', 'invalid', 'missing', 'suspicious')),
    ADD COLUMN IF NOT EXISTS quality_reasons TEXT[] DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN IF NOT EXISTS quality_breakdown JSONB DEFAULT '{}'::JSONB;

CREATE INDEX IF NOT EXISTS idx_leads_quality_score ON public.leads(user_id, quality_score DESC);
CREATE INDEX IF NOT EXISTS idx_leads_quality_label ON public.leads(user_id, quality_label);
CREATE INDEX IF NOT EXISTS idx_leads_phone_type ON public.leads(user_id, phone_type);
CREATE INDEX IF NOT EXISTS idx_leads_email_status ON public.leads(user_id, email_status);
