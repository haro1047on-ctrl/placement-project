/**
 * Repository for the Data Quality & Records System — two modes:
 *
 *  - DATABASE_URL set  -> Postgres via `pg` Pool. Tables are created from the
 *    embedded schema (mirrored in schema.sql) if absent and seeded with the
 *    fictional dataset if empty. All SQL is parameterised. Rows are loaded
 *    into a process cache so validation/metrics (which need the whole
 *    dataset for duplicate detection) stay fast; every mutation writes
 *    through to Postgres first, then updates the cache.
 *  - DATABASE_URL absent -> in-memory seeded demo singleton (clearly labelled
 *    "demo mode" in the UI). State resets when the process restarts.
 *
 * Viewer masking is enforced here, server-side: listRecords / getRecord /
 * exportCsv take the caller's role and mask email/phone for viewers.
 */
import pg from "pg";
import type {
  AuditRow,
  CompanyRecord,
  DashboardMetrics,
  DocumentRow,
  Paged,
  QualityLogRow,
  RecordIssue,
  RecordQuery,
  Role,
  SessionUser,
  SourceCheck,
} from "./types.ts";
import {
  KEY_FIELDS,
  REQUIRED_FIELDS,
  RULES,
  computeMetrics,
  isClean,
  isIsoDate,
  namesNearIdentical,
  validateAll,
  validateRecord,
} from "./validation.ts";
import { generateDataset } from "./seed-data.ts";

/* ------------------------------------------------------------------ errors */

export class StoreError extends Error {
  status: number;
  code: string;
  issues?: RecordIssue[];
  constructor(code: string, message: string, status = 400, issues?: RecordIssue[]) {
    super(message);
    this.name = code;
    this.code = code;
    this.status = status;
    this.issues = issues;
  }
}
export const validationError = (issues: RecordIssue[]) =>
  new StoreError(
    "ValidationError",
    `Record failed validation: ${issues.map((i) => `${i.ruleId} ${i.message}`).join(" ")}`,
    422,
    issues,
  );
export const sourceCheckError = () =>
  new StoreError(
    "SourceCheckError",
    "The three-point source-check is mandatory: confirm checked against source, compared with related records, and saved in the correct place (rule R8).",
    422,
  );
export const notFoundError = (what: string) =>
  new StoreError("NotFoundError", `${what} was not found.`, 404);
export const conflictError = (message: string) =>
  new StoreError("ConflictError", message, 409);

/* ----------------------------------------------------------------- masking */

export function maskEmail(email: string): string {
  if (!email) return email;
  const [user, domain] = email.split("@");
  if (!domain) return "•••";
  return `${user.slice(0, 1)}•••@${domain}`;
}

export function maskPhone(phone: string): string {
  if (!phone) return phone;
  const digits = phone.replace(/\D/g, "");
  return digits.length > 3 ? `•••• ••• ${digits.slice(-3)}` : "••••";
}

function maskRecord(record: CompanyRecord, role: Role): CompanyRecord {
  if (role === "administrator") return { ...record };
  return { ...record, email: maskEmail(record.email), phone: maskPhone(record.phone) };
}

/** Scrub raw contact values out of issue messages for viewers. */
function maskIssues(issues: RecordIssue[], record: CompanyRecord, role: Role): RecordIssue[] {
  if (role === "administrator") return issues;
  return issues.map((i) => ({
    ...i,
    message: i.message
      .split(record.email).join(maskEmail(record.email))
      .split(record.phone).join(maskPhone(record.phone)),
  }));
}

/* ------------------------------------------------------------------ schema */

/** Embedded copy of schema.sql (kept identical; seed script reuses this). */
export const SCHEMA_SQL = `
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
`;

const RECORD_COLUMNS: [keyof CompanyRecord, string][] = [
  ["id", "id"], ["category", "category"], ["contactName", "contact_name"],
  ["email", "email"], ["phone", "phone"], ["area", "area"],
  ["postcodeDistrict", "postcode_district"], ["status", "status"],
  ["priority", "priority"], ["sourceChannel", "source_channel"],
  ["dateReceived", "date_received"], ["lastUpdated", "last_updated"],
  ["assignedTo", "assigned_to"], ["documentRef", "document_ref"],
  ["sourceChecked", "source_checked"], ["sourceCheckedDate", "source_checked_date"],
  ["confidentiality", "confidentiality"], ["nextAction", "next_action"],
  ["notes", "notes"],
];
const DOCUMENT_COLUMNS: [keyof DocumentRow, string][] = [
  ["id", "id"], ["recordId", "record_id"], ["documentType", "document_type"],
  ["fileName", "file_name"], ["format", "format"], ["sizeKb", "size_kb"],
  ["dateReceived", "date_received"], ["dateFiled", "date_filed"],
  ["filedBy", "filed_by"], ["storagePath", "storage_path"], ["version", "version"],
  ["verificationStatus", "verification_status"], ["confidentiality", "confidentiality"],
];
const LOG_COLUMNS: [keyof QualityLogRow, string][] = [
  ["id", "id"], ["recordId", "record_id"], ["entryType", "entry_type"],
  ["fieldAffected", "field_affected"], ["severity", "severity"],
  ["detectedDate", "detected_date"], ["detectedBy", "detected_by"],
  ["ruleId", "rule_id"], ["status", "status"], ["resolvedDate", "resolved_date"],
  ["actionTaken", "action_taken"],
];

type Row = Record<string, unknown>;
const str = (v: unknown): string => (v == null ? "" : String(v));
const rowToRecord = (r: Row): CompanyRecord => ({
  id: str(r.id), category: str(r.category), contactName: str(r.contact_name),
  email: str(r.email), phone: str(r.phone), area: str(r.area),
  postcodeDistrict: str(r.postcode_district), status: str(r.status),
  priority: str(r.priority), sourceChannel: str(r.source_channel),
  dateReceived: str(r.date_received), lastUpdated: str(r.last_updated),
  assignedTo: str(r.assigned_to), documentRef: str(r.document_ref),
  sourceChecked: r.source_checked === true,
  sourceCheckedDate: str(r.source_checked_date),
  confidentiality: str(r.confidentiality), nextAction: str(r.next_action),
  notes: str(r.notes),
});
const rowToDocument = (r: Row): DocumentRow => ({
  id: str(r.id), recordId: str(r.record_id), documentType: str(r.document_type),
  fileName: str(r.file_name), format: str(r.format),
  sizeKb: Number(r.size_kb ?? 0), dateReceived: str(r.date_received),
  dateFiled: str(r.date_filed), filedBy: str(r.filed_by),
  storagePath: str(r.storage_path), version: Number(r.version ?? 1),
  verificationStatus: str(r.verification_status), confidentiality: str(r.confidentiality),
});
const rowToLog = (r: Row): QualityLogRow => ({
  id: str(r.id), recordId: str(r.record_id), entryType: str(r.entry_type),
  fieldAffected: str(r.field_affected), severity: str(r.severity),
  detectedDate: str(r.detected_date), detectedBy: str(r.detected_by),
  ruleId: str(r.rule_id), status: str(r.status),
  resolvedDate: str(r.resolved_date), actionTaken: str(r.action_taken),
});

/* ------------------------------------------------------------------- state */

interface State {
  mode: "demo" | "postgres";
  pool: pg.Pool | null;
  records: CompanyRecord[];
  documents: DocumentRow[];
  log: QualityLogRow[];
  audit: AuditRow[];
  auditSeq: number;
  issuesCache: Map<string, RecordIssue[]> | null;
  metricsCache: DashboardMetrics | null;
}

const globalSlot = globalThis as unknown as {
  __dqStore?: State;
  __dqStoreInit?: Promise<State>;
};

const today = () => new Date().toISOString().slice(0, 10);
const nowIso = () => new Date().toISOString();

function demoState(): State {
  const { records, documents, log } = generateDataset();
  return {
    mode: "demo", pool: null, records, documents, log,
    audit: [{
      id: 1, at: nowIso(), actor: "system", role: "system",
      action: "demo.seeded",
      detail: `In-memory demo store seeded with fictional data (${records.length} records, ${documents.length} documents, ${log.length} quality entries). No DATABASE_URL set; changes are not persisted.`,
    }],
    auditSeq: 1, issuesCache: null, metricsCache: null,
  };
}

async function bulkInsert<T extends object>(
  client: pg.PoolClient,
  table: string,
  columns: [keyof T, string][],
  rows: T[],
): Promise<void> {
  const CHUNK = 250;
  const colNames = columns.map(([, c]) => c).join(", ");
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK);
    const values: unknown[] = [];
    const tuples = chunk.map((row, r) => {
      const placeholders = columns.map((_, c) => `$${r * columns.length + c + 1}`);
      for (const [key] of columns) values.push(row[key]);
      return `(${placeholders.join(", ")})`;
    });
    await client.query(
      `INSERT INTO ${table} (${colNames}) VALUES ${tuples.join(", ")} ON CONFLICT (id) DO NOTHING`,
      values,
    );
  }
}

async function seedUsers(client: pg.PoolClient): Promise<void> {
  const admin = process.env.ADMIN_USERNAME || "admin";
  const viewer = process.env.VIEWER_USERNAME || "viewer";
  await client.query(
    `INSERT INTO users (username, role) VALUES ($1, 'administrator'), ($2, 'viewer')
     ON CONFLICT (username) DO NOTHING`,
    [admin, viewer],
  );
}

async function loadFromPostgres(pool: pg.Pool): Promise<State> {
  const client = await pool.connect();
  try {
    await client.query(SCHEMA_SQL);
    await seedUsers(client);
    const count = await client.query<{ n: string }>("SELECT count(*)::text AS n FROM records");
    if (Number(count.rows[0].n) === 0) {
      const { records, documents, log } = generateDataset();
      await client.query("BEGIN");
      try {
        await bulkInsert(client, "records", RECORD_COLUMNS, records);
        await bulkInsert(client, "documents", DOCUMENT_COLUMNS, documents);
        await bulkInsert(client, "quality_log", LOG_COLUMNS, log);
        await client.query(
          "INSERT INTO audit (actor, role, action, detail) VALUES ($1,$2,$3,$4)",
          ["system", "system", "db.seeded",
           `Postgres seeded with fictional dataset (${records.length} records, ${documents.length} documents, ${log.length} quality entries).`],
        );
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    }
    const [recs, docs, logs, audits] = await Promise.all([
      client.query("SELECT * FROM records ORDER BY id"),
      client.query("SELECT * FROM documents ORDER BY id"),
      client.query("SELECT * FROM quality_log ORDER BY id"),
      client.query("SELECT id, at, actor, role, action, detail FROM audit ORDER BY id DESC LIMIT 500"),
    ]);
    const audit: AuditRow[] = audits.rows.map((r: Row) => ({
      id: Number(r.id),
      at: r.at instanceof Date ? r.at.toISOString() : str(r.at),
      actor: str(r.actor), role: str(r.role), action: str(r.action), detail: str(r.detail),
    }));
    return {
      mode: "postgres", pool,
      records: recs.rows.map(rowToRecord),
      documents: docs.rows.map(rowToDocument),
      log: logs.rows.map(rowToLog),
      audit,
      auditSeq: audit.reduce((m, a) => Math.max(m, a.id), 0),
      issuesCache: null, metricsCache: null,
    };
  } finally {
    client.release();
  }
}

async function getState(): Promise<State> {
  if (globalSlot.__dqStore) return globalSlot.__dqStore;
  if (!globalSlot.__dqStoreInit) {
    globalSlot.__dqStoreInit = (async () => {
      const url = process.env.DATABASE_URL;
      const state = url
        ? await loadFromPostgres(new pg.Pool({ connectionString: url, max: 5 }))
        : demoState();
      globalSlot.__dqStore = state;
      return state;
    })().catch((err) => {
      globalSlot.__dqStoreInit = undefined;
      throw err;
    });
  }
  return globalSlot.__dqStoreInit;
}

function invalidate(state: State): void {
  state.issuesCache = null;
  state.metricsCache = null;
}

function issuesById(state: State): Map<string, RecordIssue[]> {
  if (!state.issuesCache) state.issuesCache = validateAll(state.records);
  return state.issuesCache;
}

async function writeAudit(
  state: State, user: SessionUser | { username: string; role: string },
  action: string, detail: string,
): Promise<void> {
  if (state.pool) {
    const res = await state.pool.query<{ id: string; at: Date }>(
      "INSERT INTO audit (actor, role, action, detail) VALUES ($1,$2,$3,$4) RETURNING id, at",
      [user.username, user.role, action, detail],
    );
    state.audit.unshift({
      id: Number(res.rows[0].id), at: res.rows[0].at.toISOString(),
      actor: user.username, role: user.role, action, detail,
    });
  } else {
    state.audit.unshift({
      id: ++state.auditSeq, at: nowIso(),
      actor: user.username, role: user.role, action, detail,
    });
  }
}

/* -------------------------------------------------------------- public API */

export async function getStoreMode(): Promise<{
  mode: "demo" | "postgres"; demo: boolean; label: string;
}> {
  const state = await getState();
  return state.mode === "demo"
    ? { mode: "demo", demo: true, label: "Demo mode — in-memory sample data" }
    : { mode: "postgres", demo: false, label: "Postgres database" };
}

export async function getMetrics(): Promise<DashboardMetrics> {
  const state = await getState();
  if (!state.metricsCache) {
    state.metricsCache = computeMetrics(state.records, state.documents, state.log);
  }
  return state.metricsCache;
}

function paginate<T>(rows: T[], page = 1, pageSize = 25): Paged<T> {
  const ps = Math.min(1000, Math.max(1, Math.floor(pageSize) || 25));
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / ps));
  const p = Math.min(pages, Math.max(1, Math.floor(page) || 1));
  return { rows: rows.slice((p - 1) * ps, p * ps), total, page: p, pageSize: ps, pages };
}

const RECORD_SORTABLE = new Set<string>([
  "id", "contactName", "category", "area", "postcodeDistrict", "status",
  "priority", "dateReceived", "lastUpdated", "assignedTo", "sourceChecked",
]);
const PRIORITY_ORDER: Record<string, number> = { High: 0, Medium: 1, Low: 2 };

export async function listRecords(
  query: RecordQuery = {},
  role: Role = "viewer",
): Promise<Paged<CompanyRecord & { issues: RecordIssue[] }>> {
  const state = await getState();
  const issues = issuesById(state);
  let rows = state.records;

  const q = (query.q ?? "").trim().toLowerCase();
  if (q) {
    rows = rows.filter((r) => {
      const hay = [
        r.id, r.contactName, r.category, r.area, r.postcodeDistrict, r.status,
        r.assignedTo, r.documentRef, r.sourceChannel,
        ...(role === "administrator" ? [r.email, r.phone] : []),
      ].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }
  if (query.status) rows = rows.filter((r) => r.status === query.status);
  if (query.category) rows = rows.filter((r) => r.category === query.category);
  if (query.quality) {
    rows = rows.filter((r) => {
      const list = issues.get(r.id) ?? [];
      switch (query.quality) {
        case "clean": return isClean(list);
        case "attention": return !isClean(list);
        case "duplicates": return list.some((i) => i.ruleId === "R6");
        case "missing-contact":
          return !r.email.trim() || !r.phone.trim() ||
            list.some((i) => i.ruleId === "R1" && (i.field === "email" || i.field === "phone"));
        default: return true;
      }
    });
  }

  const sortKey = RECORD_SORTABLE.has(query.sort ?? "") ? (query.sort as string) : "id";
  const dir = query.dir === "desc" ? -1 : 1;
  rows = [...rows].sort((a, b) => {
    if (sortKey === "priority") {
      const d = (PRIORITY_ORDER[a.priority] ?? 3) - (PRIORITY_ORDER[b.priority] ?? 3);
      if (d !== 0) return d * dir;
    } else if (sortKey === "sourceChecked") {
      if (a.sourceChecked !== b.sourceChecked) return (a.sourceChecked ? 1 : -1) * dir;
    } else {
      const av = String(a[sortKey as keyof CompanyRecord] ?? "");
      const bv = String(b[sortKey as keyof CompanyRecord] ?? "");
      const d = av.localeCompare(bv, "en-GB", { numeric: true });
      if (d !== 0) return d * dir;
    }
    return a.id.localeCompare(b.id, "en-GB", { numeric: true });
  });

  const paged = paginate(rows, query.page, query.pageSize);
  return {
    ...paged,
    rows: paged.rows.map((r) => ({
      ...maskRecord(r, role),
      issues: maskIssues(issues.get(r.id) ?? [], r, role),
    })),
  };
}

export async function getRecord(
  id: string,
  role: Role = "viewer",
): Promise<CompanyRecord & {
  issues: RecordIssue[]; documents: DocumentRow[]; log: QualityLogRow[];
}> {
  const state = await getState();
  const record = state.records.find((r) => r.id === id);
  if (!record) throw notFoundError(`Record ${id}`);
  return {
    ...maskRecord(record, role),
    issues: maskIssues(issuesById(state).get(id) ?? [], record, role),
    documents: state.documents.filter((d) => d.recordId === id || d.id === record.documentRef),
    log: state.log.filter((e) => e.recordId === id),
  };
}

export async function listDocuments(query: {
  q?: string; page?: number; pageSize?: number; sort?: string; dir?: "asc" | "desc";
} = {}): Promise<Paged<DocumentRow>> {
  const state = await getState();
  let rows = state.documents;
  const q = (query.q ?? "").trim().toLowerCase();
  if (q) {
    rows = rows.filter((d) =>
      [d.id, d.recordId, d.documentType, d.fileName, d.format, d.filedBy,
       d.storagePath, d.verificationStatus, d.confidentiality]
        .join(" ").toLowerCase().includes(q));
  }
  const sortable = new Set(["id", "recordId", "documentType", "fileName", "format",
    "sizeKb", "dateReceived", "dateFiled", "filedBy", "version", "verificationStatus"]);
  const sortKey = sortable.has(query.sort ?? "") ? (query.sort as keyof DocumentRow) : "id";
  const dir = query.dir === "desc" ? -1 : 1;
  rows = [...rows].sort((a, b) => {
    const av = a[sortKey], bv = b[sortKey];
    const d = typeof av === "number" && typeof bv === "number"
      ? av - bv
      : String(av).localeCompare(String(bv), "en-GB", { numeric: true });
    return d !== 0 ? d * dir : a.id.localeCompare(b.id, "en-GB", { numeric: true });
  });
  return paginate(rows.map((d) => ({ ...d })), query.page, query.pageSize);
}

export async function listLog(query: {
  q?: string; status?: string; page?: number; pageSize?: number;
  sort?: string; dir?: "asc" | "desc";
} = {}): Promise<Paged<QualityLogRow>> {
  const state = await getState();
  let rows = state.log;
  const q = (query.q ?? "").trim().toLowerCase();
  if (q) {
    rows = rows.filter((e) =>
      [e.id, e.recordId, e.entryType, e.fieldAffected, e.severity, e.detectedBy,
       e.ruleId, e.status, e.actionTaken].join(" ").toLowerCase().includes(q));
  }
  if (query.status) {
    const wanted = query.status.trim().toLowerCase();
    rows = rows.filter((e) =>
      wanted === "open"
        ? e.status === "Open" || e.status === "In progress"
        : e.status.toLowerCase() === wanted);
  }
  const sortable = new Set(["id", "recordId", "entryType", "fieldAffected",
    "severity", "detectedDate", "ruleId", "status", "resolvedDate"]);
  const sortKey = sortable.has(query.sort ?? "") ? (query.sort as keyof QualityLogRow) : "detectedDate";
  const dir = query.dir === "asc" ? 1 : -1; // newest first by default
  const sev: Record<string, number> = { High: 0, Medium: 1, Low: 2 };
  rows = [...rows].sort((a, b) => {
    let d: number;
    if (sortKey === "severity") d = (sev[a.severity] ?? 3) - (sev[b.severity] ?? 3);
    else d = String(a[sortKey]).localeCompare(String(b[sortKey]), "en-GB", { numeric: true });
    return d !== 0 ? d * dir : b.id.localeCompare(a.id, "en-GB", { numeric: true });
  });
  return paginate(rows.map((e) => ({ ...e })), query.page, query.pageSize);
}

export interface RuleWithCounts {
  id: string; name: string; title: string; why: string; description: string;
  month: string; pass: number; fail: number; total: number;
}

export async function getRules(): Promise<RuleWithCounts[]> {
  const state = await getState();
  const issues = issuesById(state);
  return RULES.map((rule) => {
    let fail = 0;
    for (const record of state.records) {
      if ((issues.get(record.id) ?? []).some((i) => i.ruleId === rule.id)) fail++;
    }
    return {
      id: rule.id, name: rule.name, title: rule.name, why: rule.why,
      description: rule.why, month: rule.month,
      pass: state.records.length - fail, fail, total: state.records.length,
    };
  });
}

export async function getAudit(limit = 100): Promise<AuditRow[]> {
  const state = await getState();
  const n = Math.min(500, Math.max(1, Math.floor(limit) || 100));
  return state.audit.slice(0, n).map((a) => ({ ...a }));
}

/* ------------------------------------------------------------------- atlas */

interface FieldDef {
  dataset: string; field: string; definition: string; type: string;
  required: boolean; rule: string; example: string;
}

const FIELD_DEFS: Record<string, [string, string, string]> = {
  // field: [definition, type, rule]
  id: ["Unique identifier for the row.", "text", "Primary key"],
  category: ["Record category / enquiry type.", "text", "R1 required"],
  contactName: ["Fictional contact name for the record.", "text", "R1 required, R6 duplicates"],
  email: ["Contact email (example domain in sample data). Masked for viewers.", "email", "R1 required, R2 format, R6 duplicates"],
  phone: ["Contact phone (reserved fictional range). Masked for viewers.", "phone", "R1 required, R3 format, R6 duplicates"],
  area: ["Local area the record belongs to.", "text", "R1 required, R6 duplicates"],
  postcodeDistrict: ["Outward postcode district only (e.g. SR1) — never a full address.", "text", "R1 required, R4 format"],
  status: ["Workflow status of the record.", "text", "R1 required, R7 consistency"],
  priority: ["Handling priority (High / Medium / Low).", "text", "Completeness key field"],
  sourceChannel: ["How the record arrived (e.g. email, phone, walk-in).", "text", "Completeness key field"],
  dateReceived: ["Date the record was received (YYYY-MM-DD).", "date", "R1 required, R5 date logic"],
  lastUpdated: ["Date the record was last updated (YYYY-MM-DD).", "date", "R1 required, R5 date logic"],
  assignedTo: ["Staff member responsible for the record.", "text", "R1 required"],
  documentRef: ["Reference of the linked source document.", "text", "Links to Documents Register"],
  sourceChecked: ["Whether the record was checked against its source document.", "boolean", "R8 process control"],
  sourceCheckedDate: ["Date the source-check was done.", "date", "R8 process control"],
  confidentiality: ["Handling classification (Public / Internal / Confidential / Restricted).", "text", "Completeness key field"],
  nextAction: ["The next step needed, or 'None — closed'.", "text", "R1 required, R7 consistency"],
  notes: ["Free-text working notes.", "text", "—"],
  recordId: ["Company Record this row belongs to (foreign key).", "text", "Relationship to records.id"],
  documentType: ["Type of filed document.", "text", "—"],
  fileName: ["Stored file name of the document.", "text", "—"],
  format: ["File format (e.g. PDF, DOCX).", "text", "—"],
  sizeKb: ["File size in kilobytes.", "integer", "—"],
  dateFiled: ["Date the document was filed (YYYY-MM-DD).", "date", "—"],
  filedBy: ["Staff member who filed the document.", "text", "—"],
  storagePath: ["Where the document is stored.", "text", "—"],
  version: ["Document version number.", "integer", "—"],
  verificationStatus: ["Whether the document has been verified against the record.", "text", "—"],
  entryType: ["Kind of quality/change entry.", "text", "—"],
  fieldAffected: ["Record field the issue affects.", "text", "—"],
  severity: ["Issue severity (High / Medium / Low).", "text", "Quality-score weighting"],
  detectedDate: ["Date the issue was detected (YYYY-MM-DD).", "date", "—"],
  detectedBy: ["Who or what detected the issue.", "text", "—"],
  ruleId: ["Validation rule that raised the entry (R1–R8).", "text", "Rules Register"],
  resolvedDate: ["Date the issue was resolved, blank while open.", "date", "—"],
  actionTaken: ["What was done about the issue.", "text", "—"],
};

function fieldProfile(
  dataset: string,
  rows: Record<string, unknown>[],
  fields: string[],
  invalidByField: Map<string, number>,
) {
  return fields.map((field) => {
    const missing = rows.filter((r) => {
      const v = r[field];
      return v === null || v === undefined || (typeof v === "string" && v.trim() === "");
    }).length;
    const invalid = invalidByField.get(field) ?? 0;
    const present = rows.length - missing;
    return {
      dataset, field,
      total: rows.length, present, missing, invalid,
      completeness: rows.length ? Math.round((present / rows.length) * 1000) / 10 : 100,
      presentPct: rows.length ? Math.round((present / rows.length) * 1000) / 10 : 100,
    };
  });
}

export async function getAtlas() {
  const state = await getState();
  const issues = issuesById(state);
  const metrics = await getMetrics();

  const recordFields = RECORD_COLUMNS.map(([k]) => k as string);
  const documentFields = DOCUMENT_COLUMNS.map(([k]) => k as string);
  const logFields = LOG_COLUMNS.map(([k]) => k as string);

  const invalidRecordFields = new Map<string, number>();
  for (const list of issues.values()) {
    for (const i of list) {
      if (i.ruleId !== "R1") invalidRecordFields.set(i.field, (invalidRecordFields.get(i.field) ?? 0) + 1);
    }
  }
  const invalidDates = (rows: Record<string, unknown>[], fields: string[]) => {
    const map = new Map<string, number>();
    for (const row of rows) for (const f of fields) {
      const v = row[f];
      if (typeof v === "string" && v.trim() && !isIsoDate(v)) map.set(f, (map.get(f) ?? 0) + 1);
    }
    return map;
  };

  const dictionaryFor = (
    dataset: string, fields: string[], rows: Record<string, unknown>[],
  ): FieldDef[] =>
    fields.map((field) => {
      const [definition, type, rule] = FIELD_DEFS[field] ?? ["", "text", "—"];
      const sample = rows.find((r) => r[field] !== "" && r[field] != null)?.[field];
      let example = sample == null ? "" : String(sample);
      if (field === "email") example = maskEmail(example);
      if (field === "phone") example = maskPhone(example);
      return {
        dataset, field, definition, type,
        required: dataset === "records" &&
          (REQUIRED_FIELDS as string[]).includes(field),
        rule, example,
      };
    });

  const catalogue = [
    {
      key: "records", name: "Company Records", title: "Company Records",
      rows: state.records.length, count: state.records.length,
      fields: recordFields.length,
      description: "One row per contact: who they are, how to reach them, where the record stands, and whether it has been checked against source.",
      grain: "One row per company/contact record", primaryKey: "id",
    },
    {
      key: "documents", name: "Documents Register", title: "Documents Register",
      rows: state.documents.length, count: state.documents.length,
      fields: documentFields.length,
      description: "One row per filed document, linked to its company record — the evidence each record was checked against.",
      grain: "One row per filed document", primaryKey: "id",
    },
    {
      key: "log", name: "Quality & Change Log", title: "Quality & Change Log",
      rows: state.log.length, count: state.log.length,
      fields: logFields.length,
      description: "One row per issue found or change made, with the rule that raised it, severity, and what was done.",
      grain: "One row per quality issue / change", primaryKey: "id",
    },
  ];

  const recordIds = new Set(state.records.map((r) => r.id));
  const linkedDocuments = state.documents.filter((d) => recordIds.has(d.recordId)).length;

  return {
    mode: state.mode,
    totalRecords: state.records.length,
    totalDocuments: state.documents.length,
    totalLogEntries: state.log.length,
    totalRows: state.records.length + state.documents.length + state.log.length,
    cleanRecords: metrics.cleanRecords,
    needingAttention: metrics.needingAttention,
    completeness: metrics.completeness,
    qualityScore: metrics.qualityScore,
    catalogue,
    datasets: catalogue,
    dictionary: [
      ...dictionaryFor("records", recordFields, state.records as unknown as Record<string, unknown>[]),
      ...dictionaryFor("documents", documentFields, state.documents as unknown as Record<string, unknown>[]),
      ...dictionaryFor("log", logFields, state.log as unknown as Record<string, unknown>[]),
    ],
    fieldProfiles: [
      ...fieldProfile("records", state.records as unknown as Record<string, unknown>[], recordFields, invalidRecordFields),
      ...fieldProfile("documents", state.documents as unknown as Record<string, unknown>[], documentFields,
        invalidDates(state.documents as unknown as Record<string, unknown>[], ["dateReceived", "dateFiled"])),
      ...fieldProfile("log", state.log as unknown as Record<string, unknown>[], logFields,
        invalidDates(state.log as unknown as Record<string, unknown>[], ["detectedDate", "resolvedDate"])),
    ],
    relationships: [
      {
        from: "documents.recordId", to: "records.id", type: "many-to-one",
        description: "Each filed document belongs to one company record; a record can have many documents.",
        linkedRows: linkedDocuments, totalRows: state.documents.length,
      },
      {
        from: "records.documentRef", to: "documents.id", type: "many-to-one",
        description: "Each record points back to its principal source document.",
        linkedRows: state.records.filter((r) => r.documentRef.trim()).length,
        totalRows: state.records.length,
      },
      {
        from: "quality_log.recordId", to: "records.id", type: "many-to-one",
        description: "Each quality/change entry belongs to one company record and cites the rule (R1–R8) that raised it.",
        linkedRows: state.log.filter((e) => recordIds.has(e.recordId)).length,
        totalRows: state.log.length,
      },
    ],
    keyFields: KEY_FIELDS,
    honestyNote:
      "All rows are fictional dummy data generated deterministically: invented names, reserved fictional phone ranges, example email domains, outward postcode districts only.",
  };
}

/* --------------------------------------------------------------------- CSV */

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field); field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      rows.push(row); row = [];
    } else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const csvCell = (value: unknown): string => {
  let s = value == null ? "" : String(value);
  // Neutralise spreadsheet formula injection (=, +, -, @, tab, CR leaders).
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(headers: string[], rows: Record<string, unknown>[]): string {
  const lines = [headers.join(",")];
  for (const row of rows) lines.push(headers.map((h) => csvCell(row[h])).join(","));
  return lines.join("\r\n") + "\r\n";
}

export type DatasetKey = "records" | "documents" | "log";

export async function exportCsv(
  dataset: DatasetKey | { dataset?: string; cleanOnly?: boolean; role?: Role } = "records",
  cleanOnly = false,
  role: Role = "viewer",
): Promise<string> {
  const state = await getState();
  let key: string = "records";
  if (typeof dataset === "object") {
    key = dataset.dataset ?? "records";
    cleanOnly = dataset.cleanOnly ?? cleanOnly;
    role = dataset.role ?? role;
  } else key = dataset;

  if (key === "documents") {
    const headers = DOCUMENT_COLUMNS.map(([k]) => k as string);
    return toCsv(headers, state.documents as unknown as Record<string, unknown>[]);
  }
  if (key === "log" || key === "quality_log" || key === "quality") {
    const headers = LOG_COLUMNS.map(([k]) => k as string);
    return toCsv(headers, state.log as unknown as Record<string, unknown>[]);
  }
  if (key !== "records") {
    throw new StoreError("UnknownDatasetError",
      `Unknown dataset "${key}". Use records, documents or log.`, 400);
  }
  const issues = issuesById(state);
  let rows = state.records;
  if (cleanOnly) rows = rows.filter((r) => isClean(issues.get(r.id) ?? []));
  const headers = RECORD_COLUMNS.map(([k]) => k as string);
  return toCsv(headers,
    rows.map((r) => maskRecord(r, role)) as unknown as Record<string, unknown>[]);
}

/* ---------------------------------------------------------------- mutations */

const RECORD_STRING_FIELDS = RECORD_COLUMNS
  .map(([k]) => k)
  .filter((k) => k !== "sourceChecked") as (keyof CompanyRecord)[];

function sanitiseRecord(input: Partial<CompanyRecord>): CompanyRecord {
  const out = {} as Record<string, unknown>;
  for (const field of RECORD_STRING_FIELDS) {
    const v = (input as Record<string, unknown>)[field];
    out[field] = typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim();
  }
  out.sourceChecked = input.sourceChecked === true;
  const record = out as unknown as CompanyRecord;
  record.postcodeDistrict = record.postcodeDistrict.toUpperCase();
  if (!record.priority) record.priority = "Medium";
  if (!record.confidentiality) record.confidentiality = "Internal";
  return record;
}

function assertSourceCheck(check: SourceCheck | undefined | null): void {
  if (!check || !check.checkedAgainstSource || !check.comparedRelated || !check.savedCorrectPlace) {
    throw sourceCheckError();
  }
}

/** Fast R6 duplicate check against a pool (mirrors validation.duplicateIssues). */
function duplicateIssuesFor(
  candidate: CompanyRecord, pool: CompanyRecord[], excludeId: string,
): RecordIssue[] {
  const issues: RecordIssue[] = [];
  const seen = new Set<string>();
  const email = candidate.email.trim().toLowerCase();
  const phoneDigits = candidate.phone.replace(/\D/g, "");
  for (const other of pool) {
    if (other.id === excludeId || seen.has(other.id)) continue;
    let basis = "";
    if (email && other.email.trim().toLowerCase() === email) basis = "email address";
    else if (phoneDigits && other.phone.replace(/\D/g, "") === phoneDigits) basis = "phone number";
    else if (
      candidate.area.trim() && candidate.contactName.trim() &&
      other.area.trim().toLowerCase() === candidate.area.trim().toLowerCase() &&
      Math.abs(other.contactName.length - candidate.contactName.length) <= 3 &&
      namesNearIdentical(candidate.contactName, other.contactName)
    ) basis = "near-identical name in the same area";
    if (basis) {
      seen.add(other.id);
      issues.push({
        ruleId: "R6", field: "contactName", severity: "high",
        message: `Possible duplicate of ${other.id} (${other.contactName}) — same ${basis}. Check both records before merging or deleting.`,
      });
    }
  }
  return issues;
}

/** Blocking issues = R1–R7. R8 is satisfied by the source-check on save. */
function blockingIssues(
  candidate: CompanyRecord, pool: CompanyRecord[], excludeId: string,
): RecordIssue[] {
  const own = validateRecord(candidate).filter((i) => i.ruleId !== "R8");
  return [...own, ...duplicateIssuesFor(candidate, pool, excludeId)];
}

function nextRecordId(state: State, extra: CompanyRecord[] = []): string {
  let max = 0;
  let prefix = "REC-";
  for (const r of [...state.records, ...extra]) {
    const m = r.id.match(/^(.*?)(\d+)$/);
    if (m && Number(m[2]) > max) { max = Number(m[2]); prefix = m[1]; }
  }
  let n = max + 1;
  const taken = new Set([...state.records, ...extra].map((r) => r.id));
  let id = `${prefix}${String(n).padStart(4, "0")}`;
  while (taken.has(id)) id = `${prefix}${String(++n).padStart(4, "0")}`;
  return id;
}

function nextLogId(state: State): string {
  let max = 0;
  let prefix = "LOG-";
  for (const e of state.log) {
    const m = e.id.match(/^(.*?)(\d+)$/);
    if (m && Number(m[2]) > max) { max = Number(m[2]); prefix = m[1]; }
  }
  let n = max + 1;
  const taken = new Set(state.log.map((e) => e.id));
  let id = `${prefix}${String(n).padStart(4, "0")}`;
  while (taken.has(id)) id = `${prefix}${String(++n).padStart(4, "0")}`;
  return id;
}

async function persistRecord(state: State, record: CompanyRecord, insert: boolean): Promise<void> {
  if (!state.pool) return;
  const cols = RECORD_COLUMNS.map(([, c]) => c);
  const values = RECORD_COLUMNS.map(([k]) => record[k]);
  if (insert) {
    await state.pool.query(
      `INSERT INTO records (${cols.join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")})`,
      values,
    );
  } else {
    const sets = RECORD_COLUMNS.slice(1).map(([, c], i) => `${c} = $${i + 2}`).join(", ");
    await state.pool.query(
      `UPDATE records SET ${sets} WHERE id = $1`,
      [record.id, ...values.slice(1)],
    );
  }
}

async function persistLogEntry(state: State, entry: QualityLogRow): Promise<void> {
  if (!state.pool) return;
  const cols = LOG_COLUMNS.map(([, c]) => c);
  await state.pool.query(
    `INSERT INTO quality_log (${cols.join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")})
     ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status,
       resolved_date = EXCLUDED.resolved_date, action_taken = EXCLUDED.action_taken`,
    LOG_COLUMNS.map(([k]) => entry[k]),
  );
}

/**
 * After a successful save the record passes R1–R8, so any open quality-log
 * entries for it are resolved, and a change entry records the fix.
 */
async function resolveAndLog(
  state: State, record: CompanyRecord, user: SessionUser, verb: string,
): Promise<void> {
  let resolved = 0;
  for (const entry of state.log) {
    if (entry.recordId === record.id &&
        (entry.status === "Open" || entry.status === "In progress")) {
      entry.status = "Resolved";
      entry.resolvedDate = today();
      entry.actionTaken = `${entry.actionTaken} Resolved ${today()} by ${user.username}: record ${verb} after three-point source-check; now passes R1–R8.`.trim();
      await persistLogEntry(state, entry);
      resolved++;
    }
  }
  const change: QualityLogRow = {
    id: nextLogId(state), recordId: record.id, entryType: "Change",
    fieldAffected: "record", severity: "Low", detectedDate: today(),
    detectedBy: user.username, ruleId: "R8", status: "Resolved",
    resolvedDate: today(),
    actionTaken: `Record ${verb} by ${user.username} after three-point source-check (checked against source, compared with related records, saved in correct place).${resolved ? ` ${resolved} open issue(s) resolved.` : ""}`,
  };
  state.log.push(change);
  await persistLogEntry(state, change);
}

export async function createRecord(
  input: Partial<CompanyRecord>,
  sourceCheck: SourceCheck,
  user: SessionUser,
): Promise<CompanyRecord> {
  const state = await getState();
  assertSourceCheck(sourceCheck);
  const record = sanitiseRecord(input);
  if (record.id && state.records.some((r) => r.id === record.id)) {
    throw conflictError(`Record ${record.id} already exists. Edit it instead of creating a duplicate.`);
  }
  if (!record.id) record.id = nextRecordId(state);
  record.sourceChecked = true;
  if (!record.sourceCheckedDate) record.sourceCheckedDate = today();
  if (!record.dateReceived) record.dateReceived = today();
  if (!record.lastUpdated) record.lastUpdated = today();

  const issues = blockingIssues(record, state.records, record.id);
  if (issues.length) throw validationError(issues);

  await persistRecord(state, record, true);
  state.records.push(record);
  await resolveAndLog(state, record, user, "created");
  await writeAudit(state, user, "record.create",
    `Created record ${record.id} (${record.contactName}) after source-check.`);
  invalidate(state);
  return { ...record };
}

export async function updateRecord(
  id: string,
  input: Partial<CompanyRecord>,
  sourceCheck: SourceCheck,
  user: SessionUser,
): Promise<CompanyRecord> {
  const state = await getState();
  assertSourceCheck(sourceCheck);
  const index = state.records.findIndex((r) => r.id === id);
  if (index === -1) throw notFoundError(`Record ${id}`);
  const record = sanitiseRecord({ ...state.records[index], ...input, id });
  record.sourceChecked = true;
  if (!record.sourceCheckedDate) record.sourceCheckedDate = today();
  record.lastUpdated = today();

  const issues = blockingIssues(record, state.records, id);
  if (issues.length) throw validationError(issues);

  await persistRecord(state, record, false);
  state.records[index] = record;
  await resolveAndLog(state, record, user, "updated");
  await writeAudit(state, user, "record.update",
    `Updated record ${record.id} (${record.contactName}) after source-check.`);
  invalidate(state);
  return { ...record };
}

const HEADER_ALIASES: Record<string, keyof CompanyRecord> = {};
for (const [key] of RECORD_COLUMNS) {
  HEADER_ALIASES[(key as string).toLowerCase()] = key;
}
Object.assign(HEADER_ALIASES, {
  recordid: "id", contact: "contactName", name: "contactName",
  postcode: "postcodeDistrict", district: "postcodeDistrict",
  received: "dateReceived", updated: "lastUpdated", assigned: "assignedTo",
  document: "documentRef", checked: "sourceChecked", action: "nextAction",
});
const normaliseHeader = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "");

export interface ImportReport {
  imported: number;
  rejected: number;
  errors: { row: number; message: string }[];
  warnings: string[];
}

export async function importCsv(text: string, user: SessionUser): Promise<ImportReport> {
  const state = await getState();
  const rows = parseCsv(text ?? "");
  if (rows.length < 2) {
    throw new StoreError("ImportError",
      "CSV import needs a header row plus at least one data row.", 400);
  }
  const headers = rows[0].map((h) => HEADER_ALIASES[normaliseHeader(h)]);
  const missingColumns = REQUIRED_FIELDS.filter((f) => !headers.includes(f));
  if (missingColumns.length) {
    throw new StoreError("ImportError",
      `CSV is missing required column(s): ${missingColumns.join(", ")}. Export the records CSV to see the expected headers.`,
      400);
  }

  const accepted: CompanyRecord[] = [];
  const errors: { row: number; message: string }[] = [];
  let unchecked = 0;

  for (let i = 1; i < rows.length; i++) {
    const raw: Record<string, unknown> = {};
    headers.forEach((field, c) => {
      if (!field) return;
      const value = (rows[i][c] ?? "").trim();
      raw[field] = field === "sourceChecked"
        ? /^(true|yes|y|1)$/i.test(value)
        : value;
    });
    const record = sanitiseRecord(raw as Partial<CompanyRecord>);
    if (!record.id) record.id = nextRecordId(state, accepted);
    if (state.records.some((r) => r.id === record.id) ||
        accepted.some((r) => r.id === record.id)) {
      errors.push({ row: i + 1, message: `Record ${record.id} already exists — row rejected as a duplicate ID.` });
      continue;
    }
    // R1–R7 (incl. R6 duplicates vs existing + earlier accepted rows) block a
    // row; R8 is reported as a warning + open log entry, not a rejection,
    // because imported rows still need their source-check done in-system.
    const issues = blockingIssues(record, [...state.records, ...accepted], record.id);
    if (issues.length) {
      errors.push({
        row: i + 1,
        message: issues.map((x) => `${x.ruleId} ${x.message}`).join(" "),
      });
      continue;
    }
    if (!record.sourceChecked) unchecked++;
    accepted.push(record);
  }

  for (const record of accepted) {
    await persistRecord(state, record, true);
    state.records.push(record);
    if (!record.sourceChecked) {
      const entry: QualityLogRow = {
        id: nextLogId(state), recordId: record.id, entryType: "Issue",
        fieldAffected: "sourceChecked", severity: "Low", detectedDate: today(),
        detectedBy: user.username, ruleId: "R8", status: "Open",
        resolvedDate: "",
        actionTaken: "Imported from CSV without a source-check. Check against source document, then edit the record to complete the three-point source-check.",
      };
      state.log.push(entry);
      await persistLogEntry(state, entry);
    }
  }

  const warnings = unchecked
    ? [`${unchecked} imported record(s) have not been checked against source (R8) — open entries were added to the Quality Queue.`]
    : [];
  await writeAudit(state, user, "records.import",
    `CSV import by ${user.username}: ${accepted.length} imported, ${errors.length} rejected.`);
  invalidate(state);
  return {
    imported: accepted.length,
    rejected: errors.length,
    errors: errors.slice(0, 50),
    warnings,
  };
}

export async function resetDemo(user: SessionUser): Promise<{
  records: number; documents: number; log: number; mode: string;
}> {
  const state = await getState();
  const fresh = generateDataset();
  if (state.pool) {
    const client = await state.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("TRUNCATE quality_log, documents, records");
      await bulkInsert(client, "records", RECORD_COLUMNS, fresh.records);
      await bulkInsert(client, "documents", DOCUMENT_COLUMNS, fresh.documents);
      await bulkInsert(client, "quality_log", LOG_COLUMNS, fresh.log);
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }
  state.records = fresh.records;
  state.documents = fresh.documents;
  state.log = fresh.log;
  await writeAudit(state, user, "demo.reset",
    `Demo data reset by ${user.username} to the original fictional dataset (${fresh.records.length} records, ${fresh.documents.length} documents, ${fresh.log.length} quality entries).`);
  invalidate(state);
  return {
    records: fresh.records.length, documents: fresh.documents.length,
    log: fresh.log.length, mode: state.mode,
  };
}

/** Used by scripts/seed.ts: create schema, truncate, insert, return counts. */
export async function seedDatabase(connectionString: string): Promise<{
  records: number; documents: number; log: number;
}> {
  const pool = new pg.Pool({ connectionString, max: 2 });
  const client = await pool.connect();
  try {
    await client.query(SCHEMA_SQL);
    await seedUsers(client);
    const fresh = generateDataset();
    await client.query("BEGIN");
    try {
      await client.query("TRUNCATE quality_log, documents, records");
      await bulkInsert(client, "records", RECORD_COLUMNS, fresh.records);
      await bulkInsert(client, "documents", DOCUMENT_COLUMNS, fresh.documents);
      await bulkInsert(client, "quality_log", LOG_COLUMNS, fresh.log);
      await client.query(
        "INSERT INTO audit (actor, role, action, detail) VALUES ($1,$2,$3,$4)",
        ["system", "system", "db.seeded",
         `Seed script loaded fictional dataset (${fresh.records.length} records, ${fresh.documents.length} documents, ${fresh.log.length} quality entries).`],
      );
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    }
    const counts = await client.query<{ records: string; documents: string; log: string }>(
      `SELECT (SELECT count(*) FROM records)::text AS records,
              (SELECT count(*) FROM documents)::text AS documents,
              (SELECT count(*) FROM quality_log)::text AS log`,
    );
    return {
      records: Number(counts.rows[0].records),
      documents: Number(counts.rows[0].documents),
      log: Number(counts.rows[0].log),
    };
  } finally {
    client.release();
    await pool.end();
  }
}
