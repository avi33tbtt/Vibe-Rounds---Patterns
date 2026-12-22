-- A run that follows up on one discovery (row P17.12, ND-47): the save_discovery step it starts from.
ALTER TABLE agent_run
  ADD COLUMN follow_run bigint,
  ADD COLUMN follow_number integer,
  ADD FOREIGN KEY (follow_run, follow_number) REFERENCES agent_step (run_id, number),
  ADD CHECK ((follow_run IS NULL) = (follow_number IS NULL));
