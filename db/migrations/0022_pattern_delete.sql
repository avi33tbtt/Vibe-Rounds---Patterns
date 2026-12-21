-- "Delete" hides a pattern. Its versions, runs and reviews stay, as they are append only (ND-11, ND-43).
ALTER TABLE pattern ADD COLUMN deleted_at timestamptz;
