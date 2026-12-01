-- Meta Conversions API (2026-12-01): server-side Purchase events, sent by the mail:work cron with retries.
-- Cash on delivery is queued as 'pending' when the order is created; online (Wompi) waits as 'waiting' until the payment
-- is approved. event_id is the same one the browser pixel uses, so Meta counts the sale once. user_data (hashed) is
-- removed once Meta accepts the event.
CREATE TABLE IF NOT EXISTS meta_events (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, lead_id uuid REFERENCES leads(id) ON DELETE CASCADE,
 event_name text NOT NULL, event_id text NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('waiting','pending','sent','failed','skipped')),
 payload jsonb, attempts integer NOT NULL DEFAULT 0, next_attempt_at timestamptz NOT NULL DEFAULT now(), last_error text,
 created_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz, UNIQUE(user_id,event_name,event_id)
);
CREATE INDEX IF NOT EXISTS meta_events_due ON meta_events(status,next_attempt_at);
ALTER TABLE meta_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON meta_events FROM PUBLIC;
DO $$ DECLARE r text; BEGIN
 FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role') LOOP
  EXECUTE format('REVOKE ALL ON TABLE public.meta_events FROM %I',r);
 END LOOP;
END $$;
