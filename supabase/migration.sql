-- =============================================
-- Lead Hunter — Supabase Migration Script
-- Áp dụng: supabase-postgres-best-practices
-- =============================================

-- 1. Tạo bảng leads với kiểu dữ liệu tối ưu
CREATE TABLE IF NOT EXISTS leads (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  google_place_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  website TEXT,
  address TEXT,
  rating NUMERIC(2,1) CHECK (rating >= 0 AND rating <= 5),
  review_count INTEGER CHECK (review_count >= 0),
  category TEXT,
  thumbnail_url TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  opening_hours JSONB,               -- JSONB thay vì TEXT (query được, index được)
  search_keyword TEXT NOT NULL,
  search_location TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- 2. INDEXES (Rule: query-missing-indexes — CRITICAL)
-- Index trên cột hay WHERE/JOIN
CREATE INDEX IF NOT EXISTS idx_leads_google_place_id ON leads(google_place_id);
CREATE INDEX IF NOT EXISTS idx_leads_category ON leads(category);
CREATE INDEX IF NOT EXISTS idx_leads_search_keyword ON leads(search_keyword);
CREATE INDEX IF NOT EXISTS idx_leads_search_location ON leads(search_location);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at DESC);

-- Composite index cho query phổ biến: keyword + location
CREATE INDEX IF NOT EXISTS idx_leads_keyword_location ON leads(search_keyword, search_location);

-- Partial index cho leads CÓ phone (ưu tiên cao nhất)
-- Rule: schema-partial-indexes — dùng khi chỉ query subset
CREATE INDEX IF NOT EXISTS idx_leads_has_phone ON leads(search_keyword, name)
  WHERE phone IS NOT NULL AND phone != '';

-- Partial index cho leads CÓ email
CREATE INDEX IF NOT EXISTS idx_leads_has_email ON leads(search_keyword, name)
  WHERE email IS NOT NULL AND email != '';

-- 3. ROW LEVEL SECURITY (Rule: security — CRITICAL)
-- Bật RLS (bắt buộc khi dùng anon key)
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;

-- Policy: cho phép đọc tất cả (SkillsMP: luôn dùng TO clause chỉ định role)
CREATE POLICY "leads_anon_read" ON leads
  FOR SELECT TO anon USING (true);

CREATE POLICY "leads_auth_read" ON leads
  FOR SELECT TO authenticated USING (true);

-- Policy: cho phép insert/update qua anon + authenticated
CREATE POLICY "leads_anon_insert" ON leads
  FOR INSERT TO anon WITH CHECK (true);

CREATE POLICY "leads_auth_insert" ON leads
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "leads_anon_update" ON leads
  FOR UPDATE TO anon USING (true) WITH CHECK (true);

CREATE POLICY "leads_auth_update" ON leads
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- 4. FUNCTION: auto-update updated_at
-- SkillsMP: SECURITY INVOKER + empty search_path (tránh injection)
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER leads_updated_at
  BEFORE UPDATE ON leads
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- 5. VIEW: thống kê nhanh theo keyword
CREATE OR REPLACE VIEW lead_stats AS
SELECT
  search_keyword,
  search_location,
  COUNT(*) as total,
  COUNT(*) FILTER (WHERE phone IS NOT NULL AND phone != '') as with_phone,
  COUNT(*) FILTER (WHERE email IS NOT NULL AND email != '') as with_email,
  ROUND(AVG(rating), 1) as avg_rating,
  MIN(created_at) as first_scraped,
  MAX(created_at) as last_scraped
FROM leads
GROUP BY search_keyword, search_location;
