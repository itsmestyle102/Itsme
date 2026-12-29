-- Lược đồ D1 (itsme-stats) theo mục E — plan_goi_nhiem_vu.md
-- Không tạo chỉ mục phụ trên bảng batches để tiết kiệm hạn mức ghi D1 mỗi ngày.

CREATE TABLE IF NOT EXISTS batches (
  id INTEGER PRIMARY KEY,
  at INTEGER NOT NULL,
  day TEXT NOT NULL,
  visitor TEXT NOT NULL,
  payload TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS kol_clicks (
  kol TEXT NOT NULL,
  day TEXT NOT NULL,
  visitor TEXT NOT NULL,
  PRIMARY KEY (kol, day, visitor)
);

CREATE TABLE IF NOT EXISTS kols (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  perk_vi TEXT NOT NULL DEFAULT '',
  perk_en TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  expires_at TEXT
);

CREATE TABLE IF NOT EXISTS ai_print_usage (
  day TEXT NOT NULL,
  visitor TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (day, visitor)
);
