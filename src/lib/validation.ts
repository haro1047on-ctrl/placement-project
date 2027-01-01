/**
 * Validation rules R1–R8 for the Data Quality & Records System.
 *
 * These rules model the checking work described in the Sep–Dec 2026
 * placement logs: required-field checks, format checks, date logic,
 * duplicate detection, status consistency and the source-check process
 * control. The same module runs on the server (authoritative) and can be
 * imported by the client for instant feedback — the server always
 * re-validates, so a tampered client cannot bypass a rule.
 *
 * Quality score methodology (see computeMetrics):
 *   score = round(100 × (0.6 × cleanRatio + 0.4 × (1 − issueLoad)))
 *   cleanRatio = records passing R1–R7 / total records
 *   issueLoad  = min(1, Σ severity weights / (3 × total records))
 *                with weights high=3, medium=2, low=1 (R1–R7 issues only)
 * R8 (source-checked) is a process control, not a data defect, so it is
 * excluded from "clean" and from the score; it is reported separately.
 * Completeness = populated key fields / (key fields × total records).
 */
import type {
  CompanyRecord,
  DashboardMetrics,
  DocumentRow,
  QualityLogRow,
  RecordIssue,
} from "./types.ts";

export interface RuleDefinition {
  id: string;
  name: string;
  why: string;
  month: string;
}

export const RULES: RuleDefinition[] = [
  {
    id: "R1",
    name: "Required fields present",
    why: "A record without a name, category, area, contact route, status, dates, owner or next action cannot be worked or followed up. Missing entries were the most common defect found when checking records against source.",
    month: "September 2026",
  },
  {
    id: "R2",
    name: "Email address format",
    why: "Malformed emails (missing @, spaces, no domain) bounce and break follow-up. Format is checked at entry so the error is caught while the source document is still to hand.",
    month: "September 2026",
  },
  {
    id: "R3",
    name: "Phone number format",
    why: "Phone numbers must be dialable UK numbers. Consistent formatting also makes duplicate detection by phone reliable.",
    month: "October 2026",
  },
  {
    id: "R4",
    name: "Postcode district format",
    why: "Only the outward postcode district (e.g. SR1, NE4) is stored — enough to sort and filter by area without holding a full address. A full postcode or a malformed district is flagged for correction and confidentiality.",
    month: "October 2026",
  },
  {
    id: "R5",
    name: "Date logic",
    why: "A record cannot be updated before it was received, and dates must fall inside the placement record window. Impossible dates usually mean a typing error that would corrupt month-by-month reporting.",
    month: "October 2026",
  },
  {
    id: "R6",
    name: "Duplicate detection",
    why: "The same contact entered twice (same email or phone, or a near-identical name in the same area) splits the history and causes double work. Possible duplicates are flagged for a human decision, never auto-deleted.",
    month: "November 2026",
  },
  {
    id: "R7",
    name: "Status / next-action consistency",
    why: "Status and next action must agree: a closed record should not still say 'chase documents', and an open record must always have a next step. Inconsistency is how records get lost.",
    month: "November 2026",
  },
  {
    id: "R8",
    name: "Source-checked (process control)",
    why: "Every record should be checked against its source document before it is relied on. This is a process control rather than a data defect, so it is tracked separately from the quality score.",
    month: "December 2026",
  },
];

/** Fields that must be populated for a record to be workable (R1). */
export const REQUIRED_FIELDS: (keyof CompanyRecord)[] = [
  "contactName",
  "category",
  "email",
  "phone",
  "area",
  "postcodeDistrict",
  "status",
  "dateReceived",
  "lastUpdated",
  "assignedTo",
  "nextAction",
];

/** Key fields used for the completeness percentage. */
export const KEY_FIELDS: (keyof CompanyRecord)[] = [
  ...REQUIRED_FIELDS,
  "priority",
  "sourceChannel",
  "documentRef",
  "confidentiality",
];

/** Sensible date window: the placement period plus a follow-up margin. */
export const DATE_WINDOW = { from: "2026-01-01", to: "2027-06-30" };

export const OPEN_STATUSES = [
  "New",
  "In progress",
  "Awaiting documents",
  "Awaiting reply",
];
export const CLOSED_STATUSES = ["Completed", "Closed"];
export const NO_ACTION = "None — closed";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** UK number: starts 0, 10–11 digits total, spaces allowed as separators. */
const PHONE_RE = /^0\d{2,4} \d{3,4} ?\d{0,4}$|^0\d{9,10}$/;
/** Outward postcode district only, e.g. SR1, NE4, SW1A, M14. */
const DISTRICT_RE = /^[A-Z]{1,2}\d[A-Z\d]?$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

export function isValidPhone(value: string): boolean {
  const v = value.trim();
  if (!PHONE_RE.test(v)) return false;
  const digits = v.replace(/\D/g, "");
  return digits.length === 10 || digits.length === 11;
}

export function isValidDistrict(value: string): boolean {
  return DISTRICT_RE.test(value.trim().toUpperCase());
}

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function norm(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function digits(value: string): string {
  return value.replace(/\D/g, "");
}

/** Small Levenshtein distance, capped early for speed. */
export function editDistance(a: string, b: string, cap = 3): number {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > cap) return cap + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** Near-identical names: small edit distance or same tokens reordered. */
export function namesNearIdentical(a: string, b: string): boolean {
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const ta = na.split(" ").sort().join(" ");
  const tb = nb.split(" ").sort().join(" ");
  if (ta === tb) return true;
  return editDistance(na, nb, 2) <= 2;
}

interface DuplicateIndex {
  byEmail: Map<string, CompanyRecord[]>;
  byPhone: Map<string, CompanyRecord[]>;
  byArea: Map<string, CompanyRecord[]>;
}

function buildIndex(records: CompanyRecord[]): DuplicateIndex {
  const byEmail = new Map<string, CompanyRecord[]>();
  const byPhone = new Map<string, CompanyRecord[]>();
  const byArea = new Map<string, CompanyRecord[]>();
  const push = (map: Map<string, CompanyRecord[]>, key: string, r: CompanyRecord) => {
    const list = map.get(key);
    if (list) list.push(r);
    else map.set(key, [r]);
  };
  for (const r of records) {
    if (r.email.trim()) push(byEmail, norm(r.email), r);
    if (digits(r.phone)) push(byPhone, digits(r.phone), r);
    if (r.area.trim()) push(byArea, norm(r.area), r);
  }
  return { byEmail, byPhone, byArea };
}

function duplicateIssues(
  record: CompanyRecord,
  index: DuplicateIndex,
  excludeId?: string,
): RecordIssue[] {
  const issues: RecordIssue[] = [];
  const selfId = excludeId ?? record.id;
  const seen = new Set<string>();

  const flag = (other: CompanyRecord, basis: string) => {
    if (other.id === selfId || seen.has(other.id)) return;
    seen.add(other.id);
    issues.push({
      ruleId: "R6",
      field: "contactName",
      message: `Possible duplicate of ${other.id} (${other.contactName}) — same ${basis}. Check both records before merging or deleting.`,
      severity: "high",
    });
  };

  if (record.email.trim()) {
    for (const other of index.byEmail.get(norm(record.email)) ?? []) {
      flag(other, "email address");
    }
  }
  if (digits(record.phone)) {
    for (const other of index.byPhone.get(digits(record.phone)) ?? []) {
      flag(other, "phone number");
    }
  }
  if (record.area.trim() && record.contactName.trim()) {
    for (const other of index.byArea.get(norm(record.area)) ?? []) {
      if (other.id === selfId || seen.has(other.id)) continue;
      // Cheap pre-filter before the edit-distance check.
      if (Math.abs(other.contactName.length - record.contactName.length) > 3) continue;
      if (namesNearIdentical(record.contactName, other.contactName)) {
        flag(other, "near-identical name in the same area");
      }
    }
  }
  return issues;
}

function validateWithIndex(
  record: CompanyRecord,
  index: DuplicateIndex | null,
  excludeId?: string,
): RecordIssue[] {
  const issues: RecordIssue[] = [];
  const add = (
    ruleId: string,
    field: string,
    message: string,
    severity: RecordIssue["severity"],
  ) => issues.push({ ruleId, field, message, severity });

  // R1 — required fields
  for (const field of REQUIRED_FIELDS) {
    const value = record[field];
    if (typeof value !== "string" || value.trim() === "") {
      add("R1", field, `${field} is required but missing.`, "high");
    }
  }

  // R2 — email format (only when present; absence is R1)
  if (record.email.trim() && !isValidEmail(record.email)) {
    add("R2", "email", `Email "${record.email}" is not a valid email format.`, "medium");
  }

  // R3 — phone format
  if (record.phone.trim() && !isValidPhone(record.phone)) {
    add("R3", "phone", `Phone "${record.phone}" is not a valid UK phone format.`, "medium");
  }

  // R4 — postcode district format (outward district only)
  if (record.postcodeDistrict.trim() && !isValidDistrict(record.postcodeDistrict)) {
    add(
      "R4",
      "postcodeDistrict",
      `Postcode district "${record.postcodeDistrict}" is invalid — store the outward district only (e.g. SR1).`,
      "medium",
    );
  }

  // R5 — date logic
  const receivedOk = record.dateReceived.trim() !== "" && isIsoDate(record.dateReceived);
  const updatedOk = record.lastUpdated.trim() !== "" && isIsoDate(record.lastUpdated);
  if (record.dateReceived.trim() && !receivedOk) {
    add("R5", "dateReceived", `Date received "${record.dateReceived}" is not a valid date (YYYY-MM-DD).`, "medium");
  }
  if (record.lastUpdated.trim() && !updatedOk) {
    add("R5", "lastUpdated", `Last updated "${record.lastUpdated}" is not a valid date (YYYY-MM-DD).`, "medium");
  }
  if (receivedOk && (record.dateReceived < DATE_WINDOW.from || record.dateReceived > DATE_WINDOW.to)) {
    add("R5", "dateReceived", `Date received ${record.dateReceived} is outside the record window ${DATE_WINDOW.from} to ${DATE_WINDOW.to}.`, "medium");
  }
  if (receivedOk && updatedOk && record.lastUpdated < record.dateReceived) {
    add("R5", "lastUpdated", `Last updated ${record.lastUpdated} is before date received ${record.dateReceived}.`, "high");
  }

  // R6 — duplicates (needs the surrounding dataset)
  if (index) issues.push(...duplicateIssues(record, index, excludeId));

  // R7 — status / next-action consistency
  const status = record.status.trim();
  const action = record.nextAction.trim();
  if (status && action) {
    if (CLOSED_STATUSES.includes(status) && action !== NO_ACTION && action !== "File and archive") {
      add("R7", "nextAction", `Status is "${status}" but next action is still "${action}".`, "medium");
    }
    if (OPEN_STATUSES.includes(status) && action === NO_ACTION) {
      add("R7", "nextAction", `Status is "${status}" (open) but next action says "${NO_ACTION}" — open records need a next step.`, "medium");
    }
    if (status === "Awaiting documents" && action !== "Chase outstanding documents") {
      add("R7", "nextAction", `Status is "Awaiting documents" but next action is "${action}", not "Chase outstanding documents".`, "low");
    }
    if (status === "New" && action === "File and archive") {
      add("R7", "nextAction", `Status is "New" but next action is "File and archive".`, "low");
    }
  }

  // R8 — source-checked process control
  if (!record.sourceChecked) {
    add("R8", "sourceChecked", "Record has not been checked against its source document.", "low");
  }

  return issues;
}

/**
 * Validate one record. Pass allRecords to enable R6 duplicate detection;
 * excludeId defaults to record.id (use it when validating an edit whose
 * id is not yet assigned, or pass "" for a brand-new record).
 */
export function validateRecord(
  record: CompanyRecord,
  allRecords?: CompanyRecord[],
  excludeId?: string,
): RecordIssue[] {
  const index = allRecords ? buildIndex(allRecords) : null;
  return validateWithIndex(record, index, excludeId);
}

/** Alias kept for readability at call sites. */
export const issuesForRecord = validateRecord;

/** Validate a whole dataset efficiently (one duplicate index). */
export function validateAll(records: CompanyRecord[]): Map<string, RecordIssue[]> {
  const index = buildIndex(records);
  const result = new Map<string, RecordIssue[]>();
  for (const record of records) {
    result.set(record.id, validateWithIndex(record, index));
  }
  return result;
}

/** Clean = passes R1–R7. R8 is a process control, tracked separately. */
export function isClean(issues: RecordIssue[]): boolean {
  return issues.every((i) => i.ruleId === "R8");
}

export function hasRule(issues: RecordIssue[], ruleId: string): boolean {
  return issues.some((i) => i.ruleId === ruleId);
}

/** Percentage (0–100, 1dp) of key fields populated across records. */
export function completeness(records: CompanyRecord[]): number {
  if (records.length === 0) return 100;
  let filled = 0;
  for (const record of records) {
    for (const field of KEY_FIELDS) {
      const value = record[field];
      if (typeof value === "string" && value.trim() !== "") filled++;
    }
  }
  return Math.round((filled / (records.length * KEY_FIELDS.length)) * 1000) / 10;
}

const SEVERITY_WEIGHT: Record<RecordIssue["severity"], number> = {
  high: 3,
  medium: 2,
  low: 1,
};

/**
 * Quality score 0–100. See the methodology note at the top of this file:
 * 60% weight on the share of clean records, 40% on severity-weighted
 * issue load, so a few serious defects hurt more than many trivial ones.
 */
export function qualityScore(records: CompanyRecord[], issuesById?: Map<string, RecordIssue[]>): number {
  if (records.length === 0) return 100;
  const all = issuesById ?? validateAll(records);
  let clean = 0;
  let load = 0;
  for (const record of records) {
    const issues = (all.get(record.id) ?? []).filter((i) => i.ruleId !== "R8");
    if (issues.length === 0) clean++;
    for (const issue of issues) load += SEVERITY_WEIGHT[issue.severity];
  }
  const cleanRatio = clean / records.length;
  const issueLoad = Math.min(1, load / (3 * records.length));
  return Math.round(100 * (0.6 * cleanRatio + 0.4 * (1 - issueLoad)));
}

const MONTH_LABELS: Record<string, string> = {
  "2026-09": "Sep 2026",
  "2026-10": "Oct 2026",
  "2026-11": "Nov 2026",
  "2026-12": "Dec 2026",
};

export function computeMetrics(
  records: CompanyRecord[],
  documents: DocumentRow[],
  log: QualityLogRow[],
): DashboardMetrics {
  const issuesById = validateAll(records);
  let cleanRecords = 0;
  const issueCounts = new Map<string, number>();
  for (const record of records) {
    const issues = issuesById.get(record.id) ?? [];
    if (isClean(issues)) cleanRecords++;
    for (const issue of issues) {
      const rule = RULES.find((r) => r.id === issue.ruleId);
      const label = rule ? `${rule.id} ${rule.name}` : issue.ruleId;
      issueCounts.set(label, (issueCounts.get(label) ?? 0) + 1);
    }
  }

  const statusCounts = new Map<string, number>();
  const monthCounts = new Map<string, number>();
  for (const record of records) {
    statusCounts.set(record.status, (statusCounts.get(record.status) ?? 0) + 1);
    const monthKey = record.dateReceived.slice(0, 7);
    const label = MONTH_LABELS[monthKey] ?? monthKey;
    monthCounts.set(label, (monthCounts.get(label) ?? 0) + 1);
  }

  const openIssues = log.filter(
    (entry) => entry.status === "Open" || entry.status === "In progress",
  ).length;

  return {
    totalRecords: records.length,
    totalDocuments: documents.length,
    totalLogEntries: log.length,
    openIssues,
    needingAttention: records.length - cleanRecords,
    cleanRecords,
    completeness: completeness(records),
    qualityScore: qualityScore(records, issuesById),
    issueBreakdown: [...issueCounts.entries()]
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count),
    statusBreakdown: [...statusCounts.entries()]
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count),
    monthBreakdown: [...monthCounts.entries()]
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => a.month.localeCompare(b.month)),
  };
}
