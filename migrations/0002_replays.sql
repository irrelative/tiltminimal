CREATE TABLE replays (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX replays_by_expiry ON replays(expires_at);

CREATE TABLE replay_counts (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  total INTEGER NOT NULL,
  PRIMARY KEY (day, event)
);
