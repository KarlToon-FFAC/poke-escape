CREATE TABLE IF NOT EXISTS room_trades (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  from_pid TEXT NOT NULL,
  to_pid TEXT NOT NULL,
  give_json TEXT NOT NULL,
  want_json TEXT NOT NULL,
  from_rev INTEGER NOT NULL,
  to_rev INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'done', 'cancelled')),
  cancel_reason TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  settled_at INTEGER
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_room_trades_code_status ON room_trades (code, status, expires_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_room_trades_code_from ON room_trades (code, from_pid, status);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_room_trades_code_to ON room_trades (code, to_pid, status);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS idx_room_trades_pending_from ON room_trades (code, from_pid) WHERE status = 'pending';
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS idx_room_trades_pending_to ON room_trades (code, to_pid) WHERE status = 'pending';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS trade_settlements (
  trade_id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  settled_at INTEGER NOT NULL,
  ok INTEGER NOT NULL CHECK (ok = 1)
);
