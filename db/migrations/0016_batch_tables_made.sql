-- Says that this batch's import made the shared fhir_* tables, so a failed import can be cleared away.
ALTER TABLE batch ADD COLUMN tables_made boolean NOT NULL DEFAULT false;
-- Imports stuck from before: element rows are written only after the job found no tables under the name.
UPDATE batch b SET tables_made = true
 WHERE b.state = 'pending' AND EXISTS (SELECT 1 FROM element_record e WHERE e.batch_id = b.id);
