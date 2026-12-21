-- An import can be many files. Each is kept as one part until the import job has stored it.
CREATE TABLE upload_part (
  batch_id  bigint NOT NULL REFERENCES batch (id) ON DELETE CASCADE,
  part      integer NOT NULL CHECK (part >= 0),
  resources jsonb NOT NULL,
  PRIMARY KEY (batch_id, part)
);
-- Which patient each record id belongs to, so that files reusing an id never overwrite each other.
CREATE TABLE upload_id (
  batch_id bigint NOT NULL REFERENCES batch (id) ON DELETE CASCADE,
  key      text NOT NULL,
  patient  text NOT NULL,
  digest   text NOT NULL,
  PRIMARY KEY (batch_id, key)
);
