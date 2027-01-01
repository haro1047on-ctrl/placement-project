import type {
  CompanyRecord,
  DashboardMetrics,
  DocumentRow,
  Paged,
  QualityLogRow,
  RecordIssue,
  Role,
} from "@/lib/types";

/** Pure, client-safe helpers. Backend shapes are normalised defensively:
 *  the coordinator integrates store.ts / API responses against the contract,
 *  so every reader here tolerates reasonable variations. */

export const fmtNum = (n: unknown): string => {
  const v = typeof n === "number" ? n : Number(n);
  return Number.isFinite(v) ? v.toLocaleString("en-GB") : "—";
};

export const fmtPct = (n: unknown): string => {
  const v = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(v)) return "—";
  const pct = v <= 1 ? v * 100 : v;
  return `${pct.toFixed(pct % 1 === 0 ? 0 : 1)}%`;
};

export const pctValue = (n: unknown): number => {
  const v = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(100, v <= 1 ? v * 100 : v));
};

export const titleCase = (s: string): string =>
  s
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const str = (v: unknown, fallback = ""): string =>
  typeof v === "string" ? v : v == null ? fallback : String(v);

/** Normalise any paged/list response into Paged<T>. */
export function asPaged<T>(raw: unknown, page = 1, pageSize = 25): Paged<T> {
  if (Array.isArray(raw)) {
    return { rows: raw as T[], total: raw.length, page: 1, pageSize: raw.length || pageSize, pages: 1 };
  }
  if (isObj(raw)) {
    const rows = (raw.rows ?? raw.items ?? raw.data ?? raw.results ?? []) as T[];
    const safeRows = Array.isArray(rows) ? rows : [];
    const total = num(raw.total ?? raw.count ?? safeRows.length, safeRows.length);
    const ps = num(raw.pageSize ?? raw.limit, pageSize) || pageSize;
    const p = num(raw.page, page) || page;
    const pages = num(raw.pages ?? raw.totalPages, Math.max(1, Math.ceil(total / ps))) || 1;
    return { rows: safeRows, total, page: p, pageSize: ps, pages: Math.max(1, pages) };
  }
  return { rows: [], total: 0, page, pageSize, pages: 1 };
}

export function asArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (isObj(raw)) {
    for (const key of ["rows", "items", "data", "results", "rules", "entries", "audit"]) {
      if (Array.isArray(raw[key])) return raw[key] as T[];
    }
  }
  return [];
}

export const FALLBACK_METRICS: DashboardMetrics = {
  totalRecords: 2500,
  totalDocuments: 4200,
  totalLogEntries: 650,
  openIssues: 0,
  needingAttention: 0,
  cleanRecords: 0,
  completeness: 0,
  qualityScore: 0,
  issueBreakdown: [],
  statusBreakdown: [],
  monthBreakdown: [],
};

export function asMetrics(raw: unknown): DashboardMetrics {
  if (!isObj(raw)) return FALLBACK_METRICS;
  const m = (isObj(raw.metrics) ? raw.metrics : raw) as Record<string, unknown>;
  const breakdown = (v: unknown, key: string) =>
    asArray<Record<string, unknown>>(v).map((r) => ({
      [key]: str(r[key] ?? r.label ?? r.name ?? r.type ?? r.status ?? r.month),
      count: num(r.count ?? r.value ?? r.total),
    }));
  return {
    totalRecords: num(m.totalRecords ?? m.records, FALLBACK_METRICS.totalRecords),
    totalDocuments: num(m.totalDocuments ?? m.documents, FALLBACK_METRICS.totalDocuments),
    totalLogEntries: num(m.totalLogEntries ?? m.logEntries ?? m.qualityLog, FALLBACK_METRICS.totalLogEntries),
    openIssues: num(m.openIssues ?? m.open),
    needingAttention: num(m.needingAttention ?? m.attention ?? m.flagged),
    cleanRecords: num(m.cleanRecords ?? m.clean),
    completeness: num(m.completeness),
    qualityScore: num(m.qualityScore ?? m.score),
    issueBreakdown: breakdown(m.issueBreakdown, "type") as DashboardMetrics["issueBreakdown"],
    statusBreakdown: breakdown(m.statusBreakdown, "status") as DashboardMetrics["statusBreakdown"],
    monthBreakdown: breakdown(m.monthBreakdown, "month") as DashboardMetrics["monthBreakdown"],
  };
}

export function asRecord(raw: unknown): CompanyRecord | null {
  if (!isObj(raw)) return null;
  const r = (isObj(raw.record) ? raw.record : raw) as Record<string, unknown>;
  if (!r.id && !r.contactName) return null;
  const fields: (keyof CompanyRecord)[] = [
    "id", "category", "contactName", "email", "phone", "area", "postcodeDistrict",
    "status", "priority", "sourceChannel", "dateReceived", "lastUpdated",
    "assignedTo", "documentRef", "sourceCheckedDate", "confidentiality",
    "nextAction", "notes",
  ];
  const out = {} as Record<string, unknown>;
  for (const f of fields) out[f] = str(r[f]);
  out.sourceChecked = r.sourceChecked === true || r.sourceChecked === "true" || r.sourceChecked === 1;
  return out as unknown as CompanyRecord;
}

export function asIssues(raw: unknown): RecordIssue[] {
  return asArray<Record<string, unknown>>(raw).map((r) => ({
    ruleId: str(r.ruleId ?? r.rule ?? r.id, "—"),
    field: str(r.field ?? r.fieldAffected),
    message: str(r.message ?? r.detail ?? r.description ?? r.actionTaken),
    severity: (["high", "medium", "low"].includes(str(r.severity).toLowerCase())
      ? str(r.severity).toLowerCase()
      : "medium") as RecordIssue["severity"],
  }));
}

/** Client-side mirror of the obvious checks, used only to label rows when the
 *  API does not attach issues. Server validation remains authoritative. */
export function deriveIssues(r: CompanyRecord): RecordIssue[] {
  // Mirrors src/lib/validation.ts R1-R8 (R6 duplicates need the full dataset,
  // so they are only ever reported by the server).
  const issues: RecordIssue[] = [];
  const required: [keyof CompanyRecord, string][] = [
    ["contactName", "Contact name"], ["category", "Category"], ["email", "Email"],
    ["phone", "Phone"], ["area", "Area"], ["postcodeDistrict", "Postcode district"],
    ["status", "Status"], ["dateReceived", "Date received"],
    ["lastUpdated", "Last updated"], ["assignedTo", "Assigned to"],
    ["nextAction", "Next action"],
  ];
  for (const [field, label] of required) {
    if (!String(r[field] ?? "").trim())
      issues.push({ ruleId: "R1", field, message: `${label} is required but missing.`, severity: "high" });
  }
  if (r.email && !r.email.includes("•") && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(r.email.trim()))
    issues.push({ ruleId: "R2", field: "email", message: "Email is not a valid email format.", severity: "medium" });
  if (r.phone && !r.phone.includes("•") && !/^0\d{2,4} \d{3,4} ?\d{0,4}$|^0\d{9,10}$/.test(r.phone.trim()))
    issues.push({ ruleId: "R3", field: "phone", message: "Phone is not a valid UK phone format.", severity: "medium" });
  if (r.postcodeDistrict && !/^[A-Z]{1,2}\d[A-Z\d]?$/.test(r.postcodeDistrict.trim()))
    issues.push({ ruleId: "R4", field: "postcodeDistrict", message: "Postcode district is invalid — store the outward district only (e.g. SR1).", severity: "medium" });
  if (r.dateReceived && r.lastUpdated && r.lastUpdated < r.dateReceived)
    issues.push({ ruleId: "R5", field: "lastUpdated", message: "Last updated is before date received.", severity: "high" });
  const closed = /^(completed|closed)$/i.test(r.status.trim());
  if (closed && r.nextAction && !/^none/i.test(r.nextAction.trim()))
    issues.push({ ruleId: "R7", field: "nextAction", message: "Closed record still has a next action.", severity: "medium" });
  if (!closed && r.status && /^none/i.test(r.nextAction.trim()))
    issues.push({ ruleId: "R7", field: "nextAction", message: "Open record has no next step.", severity: "medium" });
  if (!r.sourceChecked)
    issues.push({ ruleId: "R8", field: "sourceChecked", message: "Record has not been checked against its source document.", severity: "low" });
  return issues;
}

export const RECORD_FIELDS: { key: keyof CompanyRecord; label: string }[] = [
  { key: "id", label: "Record ID" },
  { key: "contactName", label: "Contact name" },
  { key: "category", label: "Category" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "area", label: "Area" },
  { key: "postcodeDistrict", label: "Postcode district" },
  { key: "status", label: "Status" },
  { key: "priority", label: "Priority" },
  { key: "sourceChannel", label: "Source channel" },
  { key: "dateReceived", label: "Date received" },
  { key: "lastUpdated", label: "Last updated" },
  { key: "assignedTo", label: "Assigned to" },
  { key: "documentRef", label: "Document reference" },
  { key: "sourceChecked", label: "Checked against source" },
  { key: "sourceCheckedDate", label: "Source-check date" },
  { key: "confidentiality", label: "Confidentiality" },
  { key: "nextAction", label: "Next action" },
  { key: "notes", label: "Notes" },
];

export const DOCUMENT_FIELDS: { key: keyof DocumentRow; label: string }[] = [
  { key: "id", label: "Document ID" },
  { key: "recordId", label: "Record ID" },
  { key: "documentType", label: "Type" },
  { key: "fileName", label: "File name" },
  { key: "format", label: "Format" },
  { key: "sizeKb", label: "Size (KB)" },
  { key: "dateReceived", label: "Received" },
  { key: "dateFiled", label: "Filed" },
  { key: "filedBy", label: "Filed by" },
  { key: "storagePath", label: "Storage path" },
  { key: "version", label: "Version" },
  { key: "verificationStatus", label: "Verification" },
  { key: "confidentiality", label: "Confidentiality" },
];

export const LOG_FIELDS: { key: keyof QualityLogRow; label: string }[] = [
  { key: "id", label: "Entry ID" },
  { key: "recordId", label: "Record ID" },
  { key: "entryType", label: "Entry type" },
  { key: "fieldAffected", label: "Field affected" },
  { key: "severity", label: "Severity" },
  { key: "detectedDate", label: "Detected" },
  { key: "detectedBy", label: "Detected by" },
  { key: "ruleId", label: "Rule" },
  { key: "status", label: "Status" },
  { key: "resolvedDate", label: "Resolved" },
  { key: "actionTaken", label: "Action taken" },
];

/** Masking is enforced server-side; this is a belt-and-braces display guard
 *  so a viewer never sees a full contact even if a payload slips through. */
export function maskEmail(email: string): string {
  if (!email || email.includes("•") || email.includes("*")) return email;
  const [user, domain] = email.split("@");
  if (!domain) return "•••";
  return `${user.slice(0, 1)}•••@${domain}`;
}

export function maskPhone(phone: string): string {
  if (!phone || phone.includes("•") || phone.includes("*")) return phone;
  const digits = phone.replace(/\D/g, "");
  return digits.length > 3 ? `•••• ••• ${digits.slice(-3)}` : "••••";
}

export function displayContact(value: string, kind: "email" | "phone", role: Role): string {
  if (role === "administrator") return value;
  return kind === "email" ? maskEmail(value) : maskPhone(value);
}

export function statusTagClass(status: string): string {
  const s = status.toLowerCase();
  if (/(complete|verified|resolved|clean|closed|filed|active)/.test(s)) return "tag ok";
  if (/(pending|review|progress|waiting|open)/.test(s)) return "tag warn";
  if (/(overdue|missing|failed|rejected|attention|duplicate)/.test(s)) return "tag bad";
  return "tag";
}

export function severityTagClass(severity: string): string {
  const s = severity.toLowerCase();
  if (s === "high" || s === "critical") return "tag sev-high";
  if (s === "medium") return "tag sev-medium";
  return "tag sev-low";
}

/** Extract human-readable errors from any API error payload. */
export function apiErrors(payload: unknown, fallback: string): string[] {
  if (isObj(payload)) {
    const out: string[] = [];
    for (const key of ["errors", "issues", "details"]) {
      const v = payload[key];
      if (Array.isArray(v)) {
        for (const item of v) {
          if (typeof item === "string") out.push(item);
          else if (isObj(item)) out.push(str(item.message ?? item.error ?? item.detail, JSON.stringify(item)));
        }
      } else if (isObj(v)) {
        for (const [field, msg] of Object.entries(v)) out.push(`${titleCase(field)}: ${str(msg)}`);
      }
    }
    if (out.length) return out;
    const single = payload.error ?? payload.message;
    if (typeof single === "string" && single) return [single];
  }
  return [fallback];
}

export async function fetchJson(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: unknown }> {
  const res = await fetch(url, { ...init, headers: { Accept: "application/json", ...(init?.headers ?? {}) } });
  let data: unknown = null;
  const text = await res.text();
  if (text) {
    try { data = JSON.parse(text); } catch { data = { error: text }; }
  }
  return { ok: res.ok, status: res.status, data };
}

export const isDemoMode = (mode: unknown): boolean => {
  if (typeof mode === "string") return /demo|memory|sample/i.test(mode);
  if (isObj(mode)) return Boolean(mode.demo ?? mode.isDemo ?? /demo|memory/i.test(str(mode.mode ?? mode.store ?? mode.kind)));
  return true; // unknown → assume the honest sample-data label
};

export const modeLabel = (mode: unknown): string => {
  if (typeof mode === "string" && mode.trim()) return titleCase(mode);
  if (isObj(mode)) {
    const label = str(mode.label ?? mode.mode ?? mode.store);
    if (label) return titleCase(label);
  }
  return isDemoMode(mode) ? "Demo mode" : "Connected database";
};
