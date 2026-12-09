-- The login throttle: password attempts per address in a 15-minute window (app/api/auth). It was
-- kept in server memory, which started over whenever an instance started and was counted
-- separately on each one; here every instance sees the same count.
--
-- ADDITIVE: creates one new table and touches nothing else. Until it has run, logging in still
-- works and the throttle falls back to the old in-memory count.
--
-- Idempotent: safe to run again.

BEGIN;

CREATE TABLE IF NOT EXISTS "LoginAttempt" (
  "ip"      TEXT NOT NULL,
  "count"   INTEGER NOT NULL,
  "resetAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LoginAttempt_pkey" PRIMARY KEY ("ip")
);

-- ─── Row level security ──────────────────────────────────────────────────────
-- As with every other public table: keeps it out of Supabase's REST API for the anon key.
ALTER TABLE "LoginAttempt" ENABLE ROW LEVEL SECURITY;

COMMIT;
