-- Atomic lead insert + job counters. This prevents worker memory counters from drifting after resume/retry.
CREATE OR REPLACE FUNCTION public.insert_lead_and_increment_counters(p_lead JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_id BIGINT;
    v_inserted BOOLEAN := FALSE;
    v_job_id TEXT := NULLIF(p_lead->>'job_id', '');
    v_has_phone BOOLEAN := COALESCE(NULLIF(p_lead->>'phone', ''), '') <> '';
    v_has_email BOOLEAN := COALESCE(NULLIF(p_lead->>'email', ''), '') <> '';
BEGIN
    INSERT INTO public.leads (
        google_place_id,
        name,
        phone,
        email,
        website,
        address,
        rating,
        review_count,
        category,
        thumbnail_url,
        latitude,
        longitude,
        opening_hours,
        quality_score,
        quality_label,
        phone_type,
        phone_status,
        email_status,
        quality_reasons,
        quality_breakdown,
        search_keyword,
        search_location,
        job_id,
        user_id,
        synced_to_cloud
    ) VALUES (
        p_lead->>'google_place_id',
        p_lead->>'name',
        NULLIF(p_lead->>'phone', ''),
        NULLIF(p_lead->>'email', ''),
        NULLIF(p_lead->>'website', ''),
        NULLIF(p_lead->>'address', ''),
        NULLIF(p_lead->>'rating', '')::REAL,
        NULLIF(p_lead->>'review_count', '')::INTEGER,
        NULLIF(p_lead->>'category', ''),
        NULLIF(p_lead->>'thumbnail_url', ''),
        NULLIF(p_lead->>'latitude', '')::REAL,
        NULLIF(p_lead->>'longitude', '')::REAL,
        COALESCE(p_lead->'opening_hours', 'null'::JSONB),
        COALESCE(NULLIF(p_lead->>'quality_score', '')::INTEGER, 0),
        COALESCE(NULLIF(p_lead->>'quality_label', ''), 'Low Quality'),
        COALESCE(NULLIF(p_lead->>'phone_type', ''), 'missing'),
        COALESCE(NULLIF(p_lead->>'phone_status', ''), 'missing'),
        COALESCE(NULLIF(p_lead->>'email_status', ''), 'missing'),
        COALESCE(ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_lead->'quality_reasons', '[]'::JSONB))), ARRAY[]::TEXT[]),
        COALESCE(p_lead->'quality_breakdown', '{}'::JSONB),
        p_lead->>'search_keyword',
        p_lead->>'search_location',
        v_job_id,
        NULLIF(p_lead->>'user_id', '')::UUID,
        COALESCE(NULLIF(p_lead->>'synced_to_cloud', '')::INTEGER, 0)
    )
    ON CONFLICT (user_id, google_place_id) DO NOTHING
    RETURNING id INTO v_id;

    v_inserted := v_id IS NOT NULL;

    IF v_inserted AND v_job_id IS NOT NULL THEN
        UPDATE public.scrape_jobs
        SET leads_found = COALESCE(leads_found, 0) + 1,
            total_found = COALESCE(total_found, 0) + 1,
            with_phone = COALESCE(with_phone, 0) + CASE WHEN v_has_phone THEN 1 ELSE 0 END,
            with_email = COALESCE(with_email, 0) + CASE WHEN v_has_email THEN 1 ELSE 0 END,
            progress = LEAST(95, GREATEST(progress, ROUND(((COALESCE(leads_found, 0) + 1)::NUMERIC / GREATEST(limit_count, 1)) * 100)::INTEGER)),
            last_heartbeat = (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
        WHERE id = v_job_id;
    END IF;

    RETURN jsonb_build_object(
        'inserted', v_inserted,
        'id', v_id,
        'hasPhone', v_has_phone,
        'hasEmail', v_has_email
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.insert_lead_and_increment_counters(JSONB) TO service_role;
