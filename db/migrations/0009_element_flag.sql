-- The source's own reference range and result flag, so a flag can say where it came from (R7).
ALTER TABLE element_record ADD COLUMN flag jsonb;
