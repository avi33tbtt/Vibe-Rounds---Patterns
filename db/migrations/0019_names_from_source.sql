-- Names for codes already imported, taken from the display the source file gave (ND-39). A loaded name is kept.
DO $$
DECLARE
  b record;
  t text[];
BEGIN
  FOR b IN SELECT name, suffix FROM batch WHERE state = 'complete' LOOP
    FOREACH t SLICE 1 IN ARRAY ARRAY[['diagnosis', 'code'], ['observation', 'code'], ['procedure', 'code'],
      ['medication', 'medicationCodeableConcept'], ['immunization', 'vaccineCode']]
    LOOP
      IF to_regclass(format('fhir_%s_%s', t[1], b.suffix)) IS NOT NULL THEN
        EXECUTE format(
          'INSERT INTO concept (system, code, display)
           SELECT DISTINCT ON (c->>''system'', c->>''code'') c->>''system'', c->>''code'', btrim(c->>''display'')
           FROM %I r, jsonb_array_elements(r.json_content->%L->''coding'') c
           WHERE r.ingestion_batch_id = %L AND btrim(c->>''system'') <> '''' AND btrim(c->>''code'') <> ''''
             AND btrim(c->>''display'') <> ''''
           ORDER BY c->>''system'', c->>''code'', btrim(c->>''display'')
           ON CONFLICT (system, code) DO NOTHING',
          format('fhir_%s_%s', t[1], b.suffix), t[2], b.name);
      END IF;
    END LOOP;
  END LOOP;
END $$;
