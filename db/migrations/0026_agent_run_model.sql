-- The provider and model the person confirmed for a run (row P17.6). A run never moves to another one.
ALTER TABLE agent_run ADD COLUMN provider text, ADD COLUMN model text;
