-- Value, unit and status as imported: part of what makes a data point distinct (glossary, R4).
-- Rows imported before this migration have none, so they are never merged.
ALTER TABLE element_record ADD COLUMN content jsonb;
