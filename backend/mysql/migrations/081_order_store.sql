ALTER TABLE orders ADD COLUMN store_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL, ADD KEY orders_store_idx (store_id,created_at)
