-- Cape Town Grocery Deals: initial schema
-- Idempotent: safe to re-run.

CREATE SCHEMA IF NOT EXISTS cape_town_grocery;

DO $$ BEGIN
  CREATE TYPE cape_town_grocery.deal_id_kind AS ENUM ('scraped','manual','api');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Auth infrastructure
CREATE TABLE IF NOT EXISTS cape_town_grocery.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  email_verified_at timestamptz,
  mfa_secret_enc text,
  mfa_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cape_town_grocery.sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES cape_town_grocery.users(id) ON DELETE CASCADE,
  session_token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON cape_town_grocery.sessions(user_id);

CREATE TABLE IF NOT EXISTS cape_town_grocery.email_verification_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES cape_town_grocery.users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cape_town_grocery.recovery_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES cape_town_grocery.users(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS recovery_codes_user_idx ON cape_town_grocery.recovery_codes(user_id);

-- Deal data
CREATE TABLE IF NOT EXISTS cape_town_grocery.deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id text NOT NULL,
  owner_id uuid REFERENCES cape_town_grocery.users(id) ON DELETE CASCADE,
  retailer text NOT NULL,
  store_scope text NOT NULL DEFAULT 'Cape Town',
  product_name text NOT NULL,
  brand text,
  category text NOT NULL,
  size text NOT NULL,
  normal_price_zar numeric(10,2),
  deal_price_zar numeric(10,2) NOT NULL,
  saving_zar numeric(10,2),
  saving_pct numeric(5,2),
  promo_type text NOT NULL DEFAULT 'general',
  rewards_program text,
  promo_code text,
  valid_from timestamptz,
  valid_to timestamptz,
  source_url text NOT NULL,
  source_type text NOT NULL DEFAULT 'leaflet',
  last_checked_at timestamptz NOT NULL DEFAULT now(),
  confidence text NOT NULL DEFAULT 'unverified',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT deals_deal_id_owner_uq UNIQUE (deal_id, owner_id)
);
CREATE INDEX IF NOT EXISTS deals_owner_idx ON cape_town_grocery.deals(owner_id);
CREATE INDEX IF NOT EXISTS deals_retailer_idx ON cape_town_grocery.deals(retailer);
CREATE INDEX IF NOT EXISTS deals_category_idx ON cape_town_grocery.deals(category);
CREATE INDEX IF NOT EXISTS deals_last_checked_idx ON cape_town_grocery.deals(last_checked_at);

-- User profiles
CREATE TABLE IF NOT EXISTS cape_town_grocery.user_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES cape_town_grocery.users(id) ON DELETE CASCADE UNIQUE,
  usual_categories jsonb NOT NULL DEFAULT '[]',
  monthly_budget_zar numeric(10,2),
  tracking_start_date timestamptz NOT NULL DEFAULT now(),
  preferred_retailers jsonb NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS user_profiles_owner_idx ON cape_town_grocery.user_profiles(owner_id);

-- User usual groceries
CREATE TABLE IF NOT EXISTS cape_town_grocery.user_usual_groceries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES cape_town_grocery.users(id) ON DELETE CASCADE,
  deal_id uuid REFERENCES cape_town_grocery.deals(id) ON DELETE SET NULL,
  category text NOT NULL,
  product_label text NOT NULL,
  monthly_qty integer NOT NULL DEFAULT 1,
  source text NOT NULL DEFAULT 'sample',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS user_usual_groceries_owner_idx ON cape_town_grocery.user_usual_groceries(owner_id);

-- Savings history
CREATE TABLE IF NOT EXISTS cape_town_grocery.savings_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES cape_town_grocery.users(id) ON DELETE CASCADE,
  deal_id uuid REFERENCES cape_town_grocery.deals(id) ON DELETE SET NULL,
  date timestamptz NOT NULL DEFAULT now(),
  basket_zar numeric(10,2) NOT NULL,
  deal_price_zar numeric(10,2) NOT NULL,
  saving_zar numeric(10,2) NOT NULL,
  saving_pct numeric(5,2) NOT NULL,
  category_coverage integer NOT NULL DEFAULT 0,
  notes text,
  record_kind text NOT NULL DEFAULT 'basket',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS savings_history_owner_idx ON cape_town_grocery.savings_history(owner_id);
CREATE INDEX IF NOT EXISTS savings_history_date_idx ON cape_town_grocery.savings_history(owner_id, date);
CREATE INDEX IF NOT EXISTS savings_history_record_kind_idx ON cape_town_grocery.savings_history(record_kind);

-- Audit log
CREATE TABLE IF NOT EXISTS cape_town_grocery.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq bigserial NOT NULL,
  owner_id uuid NOT NULL REFERENCES cape_town_grocery.users(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES cape_town_grocery.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  ip text,
  meta jsonb,
  prev_hash text,
  row_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_logs_owner_idx ON cape_town_grocery.audit_logs(owner_id);
