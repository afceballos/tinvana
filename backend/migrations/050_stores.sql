-- Multi-store (2026-12-14): an account can have several stores. Each store has its own name, subdomain, brand template
-- (colors, logo, header) and measurement (pixels, Conversions API), its own Wompi account, and its landings and orders.
-- Products, Dropi accounts, WhatsApp, AI, coupons and notifications stay shared by the account.
-- The first (primary) store of each account takes the user's id, so existing data keeps pointing to it.
CREATE TABLE IF NOT EXISTS stores (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, name text NOT NULL,
 subdomain text UNIQUE CHECK (subdomain IS NULL OR subdomain ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
 template jsonb, tracking jsonb, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS stores_user ON stores(user_id,created_at);
ALTER TABLE stores ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON stores FROM PUBLIC;
DO $$ DECLARE r text; BEGIN
 FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role') LOOP
  EXECUTE format('REVOKE ALL ON TABLE public.stores FROM %I',r);
 END LOOP;
END $$;
INSERT INTO stores(id,user_id,name,subdomain,template,tracking)
 SELECT u.id,u.id,left(coalesce(nullif(trim(u.profile->>'company_name'),''),'Mi tienda'),80),u.store_subdomain,
  (SELECT t.settings - 'ai' - 'layouts' - 'aiProvider' FROM template_settings t WHERE t.user_id=u.id),
  (SELECT s.settings FROM store_tracking s WHERE s.user_id=u.id)
 FROM users u ON CONFLICT (id) DO NOTHING;
ALTER TABLE landing_pages ADD COLUMN IF NOT EXISTS store_id uuid;
UPDATE landing_pages SET store_id=user_id WHERE store_id IS NULL;
CREATE INDEX IF NOT EXISTS landings_store ON landing_pages(store_id);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS store_id uuid;
UPDATE orders SET store_id=user_id WHERE store_id IS NULL;
CREATE INDEX IF NOT EXISTS orders_store ON orders(store_id,created_at);
-- One Wompi account per store (it was one per account).
ALTER TABLE wompi_accounts ADD COLUMN IF NOT EXISTS store_id uuid;
UPDATE wompi_accounts SET store_id=user_id WHERE store_id IS NULL;
ALTER TABLE wompi_accounts DROP CONSTRAINT IF EXISTS wompi_accounts_user_id_key;
CREATE INDEX IF NOT EXISTS wompi_accounts_user ON wompi_accounts(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS wompi_accounts_store ON wompi_accounts(store_id);
-- Stores per plan, from «Planes Tinbana»: Arranque 1, Emprende 1, Escala 3, Pro 8.
UPDATE plans SET limits=limits||jsonb_build_object('stores',CASE name WHEN 'Escala' THEN 3 WHEN 'Pro' THEN 8 ELSE 1 END)
 WHERE name IN ('Arranque','Emprende','Escala','Pro');
