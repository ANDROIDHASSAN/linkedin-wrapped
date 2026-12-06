CREATE TABLE ai_caption_daily_usage (
  day TEXT PRIMARY KEY,
  calls INTEGER NOT NULL CHECK (calls >= 0)
);
