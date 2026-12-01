-- Archived landings (2026-12-01): a landing with orders or inquiries cannot be deleted; archiving hides it from the list.
ALTER TABLE landing_pages ADD COLUMN archived_at timestamptz;
