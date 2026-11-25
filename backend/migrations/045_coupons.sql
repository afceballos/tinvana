-- Coupons (2026-11-25): store discount codes (percent or fixed), for the whole store or for chosen products, with
-- optional dates, maximum uses, minimum purchase and one use per customer (by phone). The code and the switch are
-- columns (unique per store, locked when an order uses it); the rest of the rules live in settings.
CREATE TABLE IF NOT EXISTS coupons (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 code text NOT NULL, active smallint NOT NULL DEFAULT 1, settings jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,code)
);
-- One row per landing order that used a coupon. A use counts while its order is not cancelled.
CREATE TABLE IF NOT EXISTS coupon_redemptions (
 id uuid PRIMARY KEY, coupon_id uuid NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
 lead_id uuid NOT NULL UNIQUE REFERENCES leads(id) ON DELETE CASCADE, phone text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS coupon_redemptions_phone ON coupon_redemptions(coupon_id,phone);
ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupon_redemptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON coupons,coupon_redemptions FROM PUBLIC;
DO $$ DECLARE r text; BEGIN
 FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role') LOOP
  EXECUTE format('REVOKE ALL ON TABLE public.coupons,public.coupon_redemptions FROM %I',r);
 END LOOP;
END $$;
