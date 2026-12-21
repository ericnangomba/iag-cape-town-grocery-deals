-- Cape Town Grocery Deals: security hardening
-- Database-backed rate limiting + tenant RLS.
-- Idempotent: safe to re-run. FORCE RLS is required because the application
-- connects as the schema owner (owner roles otherwise bypass RLS).

CREATE TABLE IF NOT EXISTS cape_town_grocery.rate_limits (
  key text PRIMARY KEY,
  window_start timestamptz NOT NULL,
  count integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS rate_limits_window_idx ON cape_town_grocery.rate_limits (window_start);

DO $$
DECLARE
  pk_name text;
BEGIN
  SELECT c.conname INTO pk_name
  FROM pg_constraint c
  JOIN pg_class r ON r.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = r.relnamespace
  WHERE n.nspname = 'cape_town_grocery' AND r.relname = 'rate_limits' AND c.contype = 'p'
    AND (SELECT count(*) FROM unnest(c.conkey)) > 1;
  IF pk_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE cape_town_grocery.rate_limits DROP CONSTRAINT %I', pk_name);
    ALTER TABLE cape_town_grocery.rate_limits ADD CONSTRAINT rate_limits_pkey PRIMARY KEY (key);
  END IF;
END $$;

DO $$
DECLARE
  t text;
BEGIN
  -- Tables keyed by owner_id (tenant isolation)
  FOREACH t IN ARRAY ARRAY['deals','user_profiles','user_usual_groceries','savings_history','audit_logs']
  LOOP
    EXECUTE format('ALTER TABLE cape_town_grocery.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE cape_town_grocery.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS owner_isolation ON cape_town_grocery.%I', t);
    EXECUTE format($p$
      CREATE POLICY owner_isolation ON cape_town_grocery.%I
      USING (
        current_setting('app.auth_bypass', true) = 'on'
        OR owner_id = nullif(current_setting('app.current_user_id', true), '')::uuid
      )
      WITH CHECK (
        current_setting('app.auth_bypass', true) = 'on'
        OR owner_id = nullif(current_setting('app.current_user_id', true), '')::uuid
      )
    $p$, t);
  END LOOP;

  -- Auth infrastructure keyed by user_id (auth_bypass for unauthenticated flows)
  FOREACH t IN ARRAY ARRAY['sessions','email_verification_tokens','recovery_codes']
  LOOP
    EXECUTE format('ALTER TABLE cape_town_grocery.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE cape_town_grocery.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS owner_isolation ON cape_town_grocery.%I', t);
    EXECUTE format($p$
      CREATE POLICY owner_isolation ON cape_town_grocery.%I
      USING (
        current_setting('app.auth_bypass', true) = 'on'
        OR user_id = nullif(current_setting('app.current_user_id', true), '')::uuid
      )
      WITH CHECK (
        current_setting('app.auth_bypass', true) = 'on'
        OR user_id = nullif(current_setting('app.current_user_id', true), '')::uuid
      )
    $p$, t);
  END LOOP;
END $$;
