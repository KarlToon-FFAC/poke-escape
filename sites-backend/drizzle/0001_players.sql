CREATE TABLE IF NOT EXISTS players (
  slot_hash TEXT PRIMARY KEY CHECK (length(slot_hash) = 64),
  pid TEXT NOT NULL UNIQUE CHECK (length(pid) > 0),
  name TEXT NOT NULL DEFAULT '',
  save_json TEXT,
  rev INTEGER NOT NULL DEFAULT 0 CHECK (rev >= 0),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
