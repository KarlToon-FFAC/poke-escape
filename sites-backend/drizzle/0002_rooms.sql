CREATE TABLE IF NOT EXISTS rooms (
  code TEXT PRIMARY KEY,
  host_pid TEXT NOT NULL,
  seq INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_rooms_expires_at ON rooms (expires_at);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS room_players (
  code TEXT NOT NULL,
  pid TEXT NOT NULL,
  name TEXT NOT NULL,
  state_json TEXT,
  joined_at INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  join_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (code, pid)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_room_players_pid ON room_players (pid);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_room_players_code_order ON room_players (code, join_order, joined_at);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS room_events (
  code TEXT NOT NULL,
  seq INTEGER NOT NULL,
  pid TEXT NOT NULL,
  type TEXT NOT NULL,
  data_json TEXT,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (code, seq)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_room_events_code_seq ON room_events (code, seq);
