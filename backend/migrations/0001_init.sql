CREATE TABLE counters (
  name TEXT PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0 CHECK (n >= 0)
);

CREATE TABLE personality_counts (
  id TEXT PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0 CHECK (n >= 0)
);

CREATE TABLE bucket_counts (
  metric TEXT NOT NULL,
  bucket TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0 CHECK (n >= 0),
  PRIMARY KEY (metric, bucket)
);

CREATE TABLE shares (
  id TEXT PRIMARY KEY,
  delete_token_hash TEXT NOT NULL,
  personality TEXT NOT NULL,
  year INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK (expires_at > created_at)
);

CREATE INDEX shares_expires_at_idx ON shares(expires_at);

INSERT INTO counters (name, n) VALUES ('wrapped_total', 0);
