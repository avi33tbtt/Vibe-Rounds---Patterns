-- Display names for codes. Filled from a source file; names are never made up by the app.
CREATE TABLE concept (
  system  text NOT NULL CHECK (btrim(system) <> ''),
  code    text NOT NULL CHECK (btrim(code) <> ''),
  display text NOT NULL CHECK (btrim(display) <> ''),
  PRIMARY KEY (system, code)
);
