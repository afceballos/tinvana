-- UTM and ad click ids of the visit, saved with the lead and copied to its order (2026-12-16).
ALTER TABLE leads ADD COLUMN IF NOT EXISTS attribution jsonb NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS attribution jsonb NULL, ADD COLUMN IF NOT EXISTS ad_channel varchar(20) NULL, ADD COLUMN IF NOT EXISTS ad_campaign varchar(150) NULL;
CREATE INDEX IF NOT EXISTS orders_campaign_idx ON orders(user_id,ad_campaign);
