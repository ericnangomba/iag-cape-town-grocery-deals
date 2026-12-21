-- Cape Town Grocery Deals: ingestion pipeline tables
-- Tracks sync runs per source and source state for the catalogue refresh worker.
-- Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS cape_town_grocery.sync_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL, -- checkers, picknpay, shoprite, woolworths, spar, makro, ok_foods, food_lovers
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  result text NOT NULL DEFAULT 'running', -- running / ok / error / blocked
  deals_seen integer NOT NULL DEFAULT 0,
  deals_upserted integer NOT NULL DEFAULT 0,
  cost_zarr numeric(10,2) DEFAULT 0,
  error_code text,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sync_runs_source_idx ON cape_town_grocery.sync_runs(source);
CREATE INDEX IF NOT EXISTS sync_runs_started_idx ON cape_town_grocery.sync_runs(started_at);

CREATE TABLE IF NOT EXISTS cape_town_grocery.source_state (
  source text PRIMARY KEY,
  last_success_at timestamptz,
  last_error_at timestamptz,
  last_error_code text,
  next_run_at timestamptz NOT NULL DEFAULT now(),
  etag text,
  last_modified timestamptz,
  cadence_hours integer NOT NULL DEFAULT 6,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS source_state_next_run_idx ON cape_town_grocery.source_state(next_run_at);

-- Initial source state rows (deals only ingest once sources are approved)
INSERT INTO cape_town_grocery.source_state (source, cadence_hours, next_run_at)
VALUES
  ('checkers', 6, now()),
  ('picknpay', 6, now()),
  ('shoprite', 6, now()),
  ('woolworths', 12, now()),
  ('spar', 6, now()),
  ('makro', 12, now()),
  ('ok_foods', 24, now()),
  ('food_lovers', 24, now())
ON CONFLICT (source) DO NOTHING;
