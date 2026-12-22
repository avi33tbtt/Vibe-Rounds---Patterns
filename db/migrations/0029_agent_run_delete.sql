-- "Delete" hides an agent run. Its steps and statuses stay, as they are append only (ND-4), and later follow-ups
-- still count its group sizes when hiding small ones (ND-2).
ALTER TABLE agent_run ADD COLUMN deleted_at timestamptz, ADD COLUMN deleted_by text;
