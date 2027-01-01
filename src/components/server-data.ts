import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import {
  getAtlas,
  getAudit,
  getMetrics,
  getRecord,
  getRules,
  getStoreMode,
  listDocuments,
  listLog,
  listRecords,
} from "@/lib/store";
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
} from "@/lib/types";
import {
  asArray,
  asIssues,
  asMetrics,
  asPaged,
  asRecord,
  deriveIssues,
  isDemoMode,
  modeLabel,
} from "./format";

/** Server-side access to the backend contract. Every call is wrapped so a
 *  page degrades to an honest empty/error state instead of crashing while
 *  the coordinator integrates store.ts. */

export async function requireSession(): Promise<SessionUser> {
  let session: SessionUser | null = null;
  try {
    session = (await getSession()) as SessionUser | null;
  } catch {
    session = null;
  }
  if (!session) redirect("/login");
  return session;
}

export async function optionalSession(): Promise<SessionUser | null> {
  try {
    return (await getSession()) as SessionUser | null;
  } catch {
    return null;
  }
}

export async function storeMode(): Promise<{ demo: boolean; label: string }> {
  try {
    const mode: unknown = await getStoreMode();
    return { demo: isDemoMode(mode), label: modeLabel(mode) };
  } catch {
    return { demo: true, label: "Demo mode" };
  }
}

export async function metrics(): Promise<{ data: DashboardMetrics; live: boolean }> {
  try {
    return { data: asMetrics(await getMetrics()), live: true };
  } catch {
    return { data: asMetrics(null), live: false };
  }
}

export async function records(
  query: RecordQuery,
  role: Role,
): Promise<Paged<CompanyRecord>> {
  try {
    const raw: unknown = await listRecords(query, role);
    const paged = asPaged<unknown>(raw, query.page ?? 1, query.pageSize ?? 25);
    return {
      ...paged,
      rows: paged.rows
        .map((r) => asRecord(r))
        .filter((r): r is CompanyRecord => r !== null),
    };
  } catch {
    return { rows: [], total: 0, page: query.page ?? 1, pageSize: query.pageSize ?? 25, pages: 1 };
  }
}

export interface RecordDetail {
  record: CompanyRecord;
  issues: RecordIssue[];
  documents: DocumentRow[];
  log: QualityLogRow[];
}

export async function recordDetail(id: string, role: Role): Promise<RecordDetail | null> {
  let raw: unknown = null;
  try {
    raw = await getRecord(id, role);
  } catch {
    return null;
  }
  const record = asRecord(raw);
  if (!record) return null;
  const bag = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;

  let issues = asIssues(bag.issues ?? bag.recordIssues);
  if (!issues.length) issues = deriveIssues(record);

  let documents = asArray<DocumentRow>(bag.documents ?? bag.linkedDocuments);
  let log = asArray<QualityLogRow>(bag.log ?? bag.qualityLog ?? bag.entries);

  if (!documents.length) {
    try {
      const docs = asPaged<DocumentRow>(
        await listDocuments({ q: id, page: 1, pageSize: 50, sort: "dateFiled", dir: "desc" }),
        1, 50,
      );
      documents = docs.rows.filter((d) => d.recordId === id || d.id === record.documentRef);
    } catch { /* linked documents are best-effort */ }
  }
  if (!log.length) {
    try {
      const entries = asPaged<QualityLogRow>(
        await listLog({ q: id, page: 1, pageSize: 50 }),
        1, 50,
      );
      log = entries.rows.filter((e) => e.recordId === id);
    } catch { /* quality history is best-effort */ }
  }
  return { record, issues, documents, log };
}

export async function documents(query: {
  q?: string; page?: number; pageSize?: number; sort?: string; dir?: "asc" | "desc";
}): Promise<Paged<DocumentRow>> {
  try {
    return asPaged<DocumentRow>(await listDocuments(query), query.page ?? 1, query.pageSize ?? 25);
  } catch {
    return { rows: [], total: 0, page: query.page ?? 1, pageSize: query.pageSize ?? 25, pages: 1 };
  }
}

export async function qualityLog(query: {
  q?: string; status?: string; page?: number; pageSize?: number; sort?: string; dir?: "asc" | "desc";
}): Promise<Paged<QualityLogRow>> {
  try {
    return asPaged<QualityLogRow>(await listLog(query), query.page ?? 1, query.pageSize ?? 25);
  } catch {
    return { rows: [], total: 0, page: query.page ?? 1, pageSize: query.pageSize ?? 25, pages: 1 };
  }
}

export interface RuleCount {
  id: string;
  pass?: number;
  fail?: number;
  total?: number;
  title?: string;
  description?: string;
  why?: string;
  month?: string;
}

export async function rules(): Promise<RuleCount[]> {
  try {
    const raw: unknown = await getRules();
    return asArray<Record<string, unknown>>(raw).map((r) => ({
      id: String(r.id ?? r.ruleId ?? ""),
      pass: typeof (r.pass ?? r.passing ?? r.passCount) === "number"
        ? Number(r.pass ?? r.passing ?? r.passCount) : undefined,
      fail: typeof (r.fail ?? r.failing ?? r.failCount ?? r.violations) === "number"
        ? Number(r.fail ?? r.failing ?? r.failCount ?? r.violations) : undefined,
      total: typeof r.total === "number" ? r.total : undefined,
      title: typeof (r.title ?? r.name) === "string" ? String(r.title ?? r.name) : undefined,
      description: typeof (r.description ?? r.rule) === "string" ? String(r.description ?? r.rule) : undefined,
      why: typeof (r.why ?? r.rationale) === "string" ? String(r.why ?? r.rationale) : undefined,
      month: typeof r.month === "string" ? r.month : undefined,
    })).filter((r) => r.id);
  } catch {
    return [];
  }
}

export async function atlas(): Promise<Record<string, unknown> | null> {
  try {
    const raw: unknown = await getAtlas();
    return typeof raw === "object" && raw !== null && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export async function audit(limit = 100): Promise<AuditRow[]> {
  try {
    const raw: unknown = await getAudit(limit);
    return asArray<Record<string, unknown>>(raw).map((r, i) => ({
      id: typeof r.id === "number" ? r.id : i + 1,
      at: String(r.at ?? r.createdAt ?? r.timestamp ?? ""),
      actor: String(r.actor ?? r.username ?? r.user ?? ""),
      role: String(r.role ?? ""),
      action: String(r.action ?? ""),
      detail: String(r.detail ?? r.details ?? ""),
    }));
  } catch {
    return [];
  }
}

/** Distinct facet values for filter dropdowns, scanned from a generous page.
 *  Only values that actually exist in the data are offered. */
export async function recordFacets(role: Role): Promise<{ statuses: string[]; categories: string[] }> {
  const scan = await records({ page: 1, pageSize: 500, sort: "id", dir: "asc" }, role);
  const uniq = (vals: string[]) => [...new Set(vals.filter(Boolean))].sort((a, b) => a.localeCompare(b));
  return {
    statuses: uniq(scan.rows.map((r) => r.status)),
    categories: uniq(scan.rows.map((r) => r.category)),
  };
}
