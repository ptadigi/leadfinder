-- Orders table for Revenue Tracking
CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id),
    plan TEXT NOT NULL,
    amount INTEGER NOT NULL DEFAULT 0,
    invoice_number TEXT UNIQUE NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    paid_at TIMESTAMPTZ,
    payment_method TEXT,
    payment_ref TEXT,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_invoice ON orders(invoice_number);

ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- RLS: service_role full access
CREATE POLICY "orders_service_all" ON orders
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- RLS: authenticated users can read their own orders
CREATE POLICY "orders_user_read" ON orders
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

-- RLS: authenticated users can insert their own orders
CREATE POLICY "orders_user_insert" ON orders
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));

-- Auto-update updated_at
CREATE TRIGGER orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
