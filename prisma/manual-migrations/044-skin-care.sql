-- Self Care → Skin Care: the steps of the routine ticked off, per day. The routine itself lives in
-- the repo (lib/skin-care.ts); this table only holds what you did with it.
--
-- ADDITIVE: creates one new table and touches nothing else. The Skin Care page still shows the
-- routine before this has run; only the ticks wait for it.
--
-- Idempotent: safe to run again.

BEGIN;

CREATE TABLE IF NOT EXISTS "SkinCareCheck" (
  "date"      DATE NOT NULL,
  "step"      TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SkinCareCheck_pkey" PRIMARY KEY ("date", "step")
);

-- ─── Row level security ──────────────────────────────────────────────────────
-- As with every other public table: keeps it out of Supabase's REST API for the anon key.
ALTER TABLE "SkinCareCheck" ENABLE ROW LEVEL SECURITY;

COMMIT;
