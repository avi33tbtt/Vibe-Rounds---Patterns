-- The batch a pattern was found in by exploring. A run on that batch is discovery, not a test (ND-35).
ALTER TABLE pattern ADD COLUMN found_in_batch bigint REFERENCES batch (id);
