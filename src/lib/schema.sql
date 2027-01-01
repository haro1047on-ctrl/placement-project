-- Data Quality & Records System — Postgres schema.
-- Mirrors SCHEMA_SQL embedded in src/lib/store.ts (the app creates these
-- tables automatically on first use when DATABASE_URL is set; this file is
-- the readable reference and can be applied manually).
-- All seeded rows are fictional dummy data.
--
-- users: documents the two demo accounts. Authentication itself is
-- env-managed (ADMIN_*/VIEWER_* in src/lib/auth.ts); password_hash holds
-- no usable password. Seed rows are inserted by the app/seed script with
-- the configured usernames.
CREATE TABLE IF NOT EXISTS users (
  username TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('administrator','viewer')),
  password_hash TEXT NOT NULL DEFAULT 'env-managed',
  note TEXT NOT NULL DEFAULT 'Demo accounts are authenticated from environment variables (see src/lib/auth.ts); this row documents the account, it does not hold a usable password.'
);
CREATE TABLE IF NOT EXISTS records (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL DEFAULT '',
  contact_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  area TEXT NOT NULL DEFAULT '',
  postcode_district TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT '',
  source_channel TEXT NOT NULL DEFAULT '',
  date_received TEXT NOT NULL DEFAULT '',
  last_updated TEXT NOT NULL DEFAULT '',
  assigned_to TEXT NOT NULL DEFAULT '',
  document_ref TEXT NOT NULL DEFAULT '',
  source_checked BOOLEAN NOT NULL DEFAULT FALSE,
  source_checked_date TEXT NOT NULL DEFAULT '',
  confidentiality TEXT NOT NULL DEFAULT '',
  next_action TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  record_id TEXT NOT NULL REFERENCES records(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  format TEXT NOT NULL DEFAULT '',
  size_kb INTEGER NOT NULL DEFAULT 0,
  date_received TEXT NOT NULL DEFAULT '',
  date_filed TEXT NOT NULL DEFAULT '',
  filed_by TEXT NOT NULL DEFAULT '',
  storage_path TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1,
  verification_status TEXT NOT NULL DEFAULT '',
  confidentiality TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS quality_log (
  id TEXT PRIMARY KEY,
  record_id TEXT NOT NULL,
  entry_type TEXT NOT NULL DEFAULT '',
  field_affected TEXT NOT NULL DEFAULT '',
  severity TEXT NOT NULL DEFAULT '',
  detected_date TEXT NOT NULL DEFAULT '',
  detected_by TEXT NOT NULL DEFAULT '',
  rule_id TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT '',
  resolved_date TEXT NOT NULL DEFAULT '',
  action_taken TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS audit (
  id BIGSERIAL PRIMARY KEY,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor TEXT NOT NULL,
  role TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_documents_record ON documents(record_id);
CREATE INDEX IF NOT EXISTS idx_log_record ON quality_log(record_id);
CREATE INDEX IF NOT EXISTS idx_log_status ON quality_log(status);
CREATE INDEX IF NOT EXISTS idx_records_status ON records(status);
