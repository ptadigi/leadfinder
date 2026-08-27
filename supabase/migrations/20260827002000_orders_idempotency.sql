-- Phase 00 (payment hotfix): idempotency key for IPN processing.
-- Forward-only, additive, guarded. Safe to run against a populated DB.
-- A single SePay transaction id must map to at most one processed order,
-- so duplicate IPN deliveries cannot double-grant entitlements.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS transaction_id TEXT;

-- Partial unique index: only enforce uniqueness on real (non-null) tx ids.
-- Existing rows (null transaction_id) are unaffected.
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_transaction_id
  ON public.orders (transaction_id)
  WHERE transaction_id IS NOT NULL;
