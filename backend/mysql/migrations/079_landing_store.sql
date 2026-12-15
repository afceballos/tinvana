ALTER TABLE landing_pages ADD COLUMN store_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL, ADD KEY landings_store_idx (store_id)
