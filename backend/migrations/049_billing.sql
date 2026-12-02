-- Plan billing with Wompi (2026-12-02): Tinbana's own Wompi account (keys encrypted in app_settings 'billing_wompi')
-- charges each plan month in COP. Every checkout is a billing_payments row (reference tbp-…); an approved Wompi event
-- extends the account's plan one period. users.billing_status says whether the plan is paid ('active') or lapsed.
ALTER TABLE users ADD COLUMN IF NOT EXISTS billing_status text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS plan_reminded_at timestamptz;
CREATE TABLE IF NOT EXISTS billing_payments (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, plan_id uuid REFERENCES plans(id) ON DELETE SET NULL,
 plan_name text NOT NULL, reference text NOT NULL UNIQUE, amount_in_cents bigint NOT NULL, currency text NOT NULL DEFAULT 'COP',
 environment text NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined','error','voided')),
 transaction_id text, payment_method text, paid_at timestamptz, plan_until timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS billing_payments_user ON billing_payments(user_id,created_at);
ALTER TABLE billing_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON billing_payments FROM PUBLIC;
DO $$ DECLARE r text; BEGIN
 FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role') LOOP
  EXECUTE format('REVOKE ALL ON TABLE public.billing_payments FROM %I',r);
 END LOOP;
END $$;
