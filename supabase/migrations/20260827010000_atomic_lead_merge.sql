-- Atomic duplicate-lead merge with provenance.
-- Forward-only, tenant-scoped, service-role only.

CREATE TABLE IF NOT EXISTS public.lead_merge_history (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  primary_id BIGINT NOT NULL,
  duplicate_ids BIGINT[] NOT NULL DEFAULT ARRAY[]::BIGINT[],
  merged_fields JSONB NOT NULL DEFAULT '{}'::JSONB,
  merged_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lead_merge_history_user_time
  ON public.lead_merge_history (user_id, created_at DESC);

ALTER TABLE public.lead_merge_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lead_merge_history_select_own ON public.lead_merge_history;
CREATE POLICY lead_merge_history_select_own
  ON public.lead_merge_history
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

GRANT SELECT ON public.lead_merge_history TO authenticated;
GRANT ALL ON public.lead_merge_history TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.lead_merge_history_id_seq TO service_role;

CREATE OR REPLACE FUNCTION public.merge_duplicate_leads_atomic(
  p_user_id UUID,
  p_primary_id BIGINT,
  p_duplicate_ids BIGINT[],
  p_enriched JSONB DEFAULT '{}'::JSONB
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owned_duplicates INTEGER;
  v_deleted INTEGER;
BEGIN
  IF p_user_id IS NULL OR p_primary_id IS NULL THEN
    RAISE EXCEPTION 'user_id and primary_id are required';
  END IF;

  IF p_duplicate_ids IS NULL OR cardinality(p_duplicate_ids) = 0 THEN
    RETURN 0;
  END IF;

  IF p_primary_id = ANY(p_duplicate_ids) THEN
    RAISE EXCEPTION 'primary_id cannot appear in duplicate_ids';
  END IF;

  -- Lock + validate tenant ownership for primary.
  PERFORM 1 FROM public.leads
   WHERE id = p_primary_id AND user_id = p_user_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'primary lead not found or not owned';
  END IF;

  -- Lock + validate every duplicate belongs to the same tenant.
  SELECT COUNT(*) INTO v_owned_duplicates
    FROM public.leads
   WHERE id = ANY(p_duplicate_ids) AND user_id = p_user_id
   FOR UPDATE;
  IF v_owned_duplicates <> cardinality(p_duplicate_ids) THEN
    RAISE EXCEPTION 'one or more duplicate leads not found or not owned';
  END IF;

  -- Enrich only fields selected by the application. Existing values remain
  -- unchanged when a key is absent.
  UPDATE public.leads SET
    phone = CASE WHEN p_enriched ? 'phone' THEN p_enriched->>'phone' ELSE phone END,
    email = CASE WHEN p_enriched ? 'email' THEN p_enriched->>'email' ELSE email END,
    website = CASE WHEN p_enriched ? 'website' THEN p_enriched->>'website' ELSE website END,
    address = CASE WHEN p_enriched ? 'address' THEN p_enriched->>'address' ELSE address END,
    category = CASE WHEN p_enriched ? 'category' THEN p_enriched->>'category' ELSE category END,
    thumbnail_url = CASE WHEN p_enriched ? 'thumbnail_url' THEN p_enriched->>'thumbnail_url' ELSE thumbnail_url END,
    opening_hours = CASE WHEN p_enriched ? 'opening_hours' THEN p_enriched->'opening_hours' ELSE opening_hours END,
    rating = CASE WHEN p_enriched ? 'rating' THEN (p_enriched->>'rating')::REAL ELSE rating END,
    review_count = CASE WHEN p_enriched ? 'review_count' THEN (p_enriched->>'review_count')::INTEGER ELSE review_count END,
    updated_at = NOW()
  WHERE id = p_primary_id AND user_id = p_user_id;

  DELETE FROM public.leads
   WHERE id = ANY(p_duplicate_ids) AND user_id = p_user_id;
  GET DIAGNOSTICS v_deleted = ROW_COUNT;

  IF v_deleted <> cardinality(p_duplicate_ids) THEN
    RAISE EXCEPTION 'deleted % rows, expected %', v_deleted, cardinality(p_duplicate_ids);
  END IF;

  INSERT INTO public.lead_merge_history
    (user_id, primary_id, duplicate_ids, merged_fields, merged_count)
  VALUES
    (p_user_id, p_primary_id, p_duplicate_ids, p_enriched, v_deleted);

  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.merge_duplicate_leads_atomic(UUID, BIGINT, BIGINT[], JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.merge_duplicate_leads_atomic(UUID, BIGINT, BIGINT[], JSONB) FROM anon;
REVOKE ALL ON FUNCTION public.merge_duplicate_leads_atomic(UUID, BIGINT, BIGINT[], JSONB) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.merge_duplicate_leads_atomic(UUID, BIGINT, BIGINT[], JSONB) TO service_role;
