ALTER TABLE wompi_accounts ADD COLUMN store_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL, ADD KEY wompi_accounts_user_idx (user_id)
