"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CompanyRecord, Paged, Role } from "@/lib/types";
import {
  apiErrors,
  asPaged,
  asRecord,
  deriveIssues,
  displayContact,
  fetchJson,
  fmtNum,
  statusTagClass,
  titleCase,
} from "./format";

export interface RecordsInitialQuery {
  q: string;
  status: string;
  category: string;
  quality: string;
  sort: string;
  dir: "asc" | "desc";
  page: number;
}

const VIEWS = [
  { value: "", label: "All records" },
  { value: "attention", label: "Needs attention" },
  { value: "duplicates", label: "Duplicates" },
  { value: "missing-contact", label: "Missing contact" },
  { value: "clean", label: "Clean" },
];

const COLUMNS: { key: string; label: string; sortable: boolean }[] = [
  { key: "id", label: "Record", sortable: true },
  { key: "contactName", label: "Contact", sortable: true },
  { key: "category", label: "Category", sortable: true },
  { key: "email", label: "Email", sortable: false },
  { key: "phone", label: "Phone", sortable: false },
  { key: "status", label: "Status", sortable: true },
  { key: "priority", label: "Priority", sortable: true },
  { key: "dateReceived", label: "Received", sortable: true },
  { key: "quality", label: "Checks", sortable: false },
];

const PAGE_SIZE = 25;

export default function RecordsTable({
  initial,
  initialQuery,
  statuses,
  categories,
  role,
}: {
  initial: Paged<CompanyRecord>;
  initialQuery: RecordsInitialQuery;
  statuses: string[];
  categories: string[];
  role: Role;
}) {
  const [query, setQuery] = useState<RecordsInitialQuery>(initialQuery);
  const [data, setData] = useState<Paged<CompanyRecord>>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchText, setSearchText] = useState(initialQuery.q);
  const firstRun = useRef(true);
  const requestSeq = useRef(0);

  const load = useCallback(async (q: RecordsInitialQuery) => {
    const seq = ++requestSeq.current;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({
      page: String(q.page),
      pageSize: String(PAGE_SIZE),
      sort: q.sort,
      dir: q.dir,
    });
    if (q.q) params.set("q", q.q);
    if (q.status) params.set("status", q.status);
    if (q.category) params.set("category", q.category);
    if (q.quality) params.set("quality", q.quality);
    try {
      const { ok, data: payload } = await fetchJson(`/api/records?${params.toString()}`);
      if (seq !== requestSeq.current) return;
      if (!ok) {
        setError(apiErrors(payload, "The records could not be loaded.")[0]);
        return;
      }
      const paged = asPaged<unknown>(payload, q.page, PAGE_SIZE);
      setData({
        ...paged,
        rows: paged.rows.map((r) => asRecord(r)).filter((r): r is CompanyRecord => r !== null),
      });
      const urlParams = new URLSearchParams();
      if (q.q) urlParams.set("q", q.q);
      if (q.status) urlParams.set("status", q.status);
      if (q.category) urlParams.set("category", q.category);
      if (q.quality) urlParams.set("quality", q.quality);
      if (q.page > 1) urlParams.set("page", String(q.page));
      window.history.replaceState(null, "", `/records${urlParams.toString() ? `?${urlParams}` : ""}`);
    } catch {
      if (seq === requestSeq.current) setError("Could not reach the records service. Try again.");
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    void load(query);
  }, [query, load]);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery((prev) => (prev.q === searchText ? prev : { ...prev, q: searchText, page: 1 }));
    }, 350);
    return () => clearTimeout(t);
  }, [searchText]);

  const set = (patch: Partial<RecordsInitialQuery>) =>
    setQuery((prev) => ({ ...prev, page: 1, ...patch }));

  const toggleSort = (key: string) =>
    setQuery((prev) => ({
      ...prev,
      page: 1,
      sort: key,
      dir: prev.sort === key && prev.dir === "asc" ? "desc" : "asc",
    }));

  const from = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
  const to = Math.min(data.total, data.page * data.pageSize);
  const isAdmin = role === "administrator";

  return (
    <div>
      <div className="saved-views" role="group" aria-label="Saved views">
        {VIEWS.map((v) => (
          <button
            key={v.value || "all"}
            type="button"
            aria-pressed={query.quality === v.value}
            onClick={() => set({ quality: v.value })}
          >
            {v.label}
          </button>
        ))}
      </div>

      <div className="toolbar" style={{ marginTop: "1.2rem" }}>
        <div className="field grow">
          <label htmlFor="record-search">Search records</label>
          <input
            id="record-search"
            type="search"
            placeholder="Name, email, area, record ID…"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="status-filter">Status</label>
          <select id="status-filter" value={query.status} onChange={(e) => set({ status: e.target.value })}>
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>{titleCase(s)}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="category-filter">Category</label>
          <select id="category-filter" value={query.category} onChange={(e) => set({ category: e.target.value })}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{titleCase(c)}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <span className="field-label">Export</span>
          <div className="btn-row">
            <a className="btn secondary small" href="/api/export?dataset=records">CSV — all</a>
            <a className="btn secondary small" href="/api/export?dataset=records&clean=1">CSV — clean only</a>
          </div>
        </div>
        {isAdmin && (
          <div className="field">
            <span className="field-label">New record</span>
            <Link className="btn small" href="/records/new">Add record</Link>
          </div>
        )}
      </div>

      {isAdmin && <ImportCsv onImported={() => void load(query)} />}

      <p className="sub-note" style={{ marginTop: "1rem" }} aria-live="polite">
        {loading
          ? "Loading records…"
          : `${fmtNum(data.total)} record${data.total === 1 ? "" : "s"} match this view.`}
        {role === "viewer" && " Contact details are masked for viewers."}
      </p>

      {error ? (
        <div className="state-box is-error" role="alert">
          <strong>Records could not be loaded</strong>
          {error}{" "}
          <button type="button" className="btn secondary small" onClick={() => void load(query)}>
            Try again
          </button>
        </div>
      ) : data.rows.length === 0 && !loading ? (
        <div className="state-box">
          <strong>No records match</strong>
          Nothing in the register matches this search and these filters. Clear the
          search or choose a different saved view.
        </div>
      ) : (
        <div className="table-scroll">
          <table className="ledger">
            <caption className="num">
              Showing {fmtNum(from)}–{fmtNum(to)} of {fmtNum(data.total)} records
              {query.quality ? ` in the “${VIEWS.find((v) => v.value === query.quality)?.label ?? query.quality}” view` : ""}.
            </caption>
            <thead>
              <tr>
                {COLUMNS.map((col) => (
                  <th
                    key={col.key}
                    aria-sort={
                      col.sortable && query.sort === col.key
                        ? query.dir === "asc" ? "ascending" : "descending"
                        : undefined
                    }
                  >
                    {col.sortable ? (
                      <button type="button" className="sort-btn" onClick={() => toggleSort(col.key)}>
                        {col.label}
                        {query.sort === col.key && (
                          <span className="sort-arrow" aria-hidden="true">
                            {query.dir === "asc" ? " ↑" : " ↓"}
                          </span>
                        )}
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => {
                const allIssues = deriveIssues(r);
                const issues = allIssues.filter((i) => i.ruleId !== "R8");
                const unchecked = allIssues.some((i) => i.ruleId === "R8");
                return (
                  <tr key={r.id}>
                    <td className="mono">
                      <Link className="row-link" href={`/records/${encodeURIComponent(r.id)}`}>
                        {r.id}
                      </Link>
                    </td>
                    <td>
                      <Link className="row-link" href={`/records/${encodeURIComponent(r.id)}`}>
                        {r.contactName || "(no name)"}
                      </Link>
                      <br />
                      <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
                        {r.area}{r.postcodeDistrict ? ` · ${r.postcodeDistrict}` : ""}
                      </span>
                    </td>
                    <td>{titleCase(r.category)}</td>
                    <td>
                      {r.email ? (
                        <span className={role === "viewer" ? "masked" : undefined}>
                          {displayContact(r.email, "email", role)}
                        </span>
                      ) : (
                        <span className="tag bad">Missing</span>
                      )}
                    </td>
                    <td>
                      {r.phone ? (
                        <span className={role === "viewer" ? "masked" : undefined}>
                          {displayContact(r.phone, "phone", role)}
                        </span>
                      ) : (
                        <span className="tag bad">Missing</span>
                      )}
                    </td>
                    <td><span className={statusTagClass(r.status)}>{titleCase(r.status)}</span></td>
                    <td>{titleCase(r.priority)}</td>
                    <td className="num">{r.dateReceived}</td>
                    <td>
                      {issues.length === 0 ? (
                        unchecked ? (
                          <span className="tag warn" title="Passes R1–R7 but not yet checked against source (R8)">
                            Clean · unchecked
                          </span>
                        ) : (
                          <span className="tag ok">Clean</span>
                        )
                      ) : (
                        <span className="tag warn" title={issues.map((i) => `${i.ruleId}: ${i.message}`).join("\n")}>
                          {issues.length} issue{issues.length === 1 ? "" : "s"} · {issues.map((i) => i.ruleId).join(" ")}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="pagination">
        <span className="counts">
          Page <strong>{fmtNum(data.page)}</strong> of <strong>{fmtNum(data.pages)}</strong> ·{" "}
          <strong>{fmtNum(from)}–{fmtNum(to)}</strong> of <strong>{fmtNum(data.total)}</strong> records
        </span>
        <span className="page-btns">
          <button type="button" disabled={data.page <= 1 || loading}
            onClick={() => setQuery((p) => ({ ...p, page: Math.max(1, p.page - 1) }))}>
            ← Previous
          </button>
          <button type="button" disabled={data.page >= data.pages || loading}
            onClick={() => setQuery((p) => ({ ...p, page: Math.min(data.pages, p.page + 1) }))}>
            Next →
          </button>
        </span>
      </div>
    </div>
  );
}

function ImportCsv({ onImported }: { onImported: () => void }) {
  const [report, setReport] = useState<{ ok: boolean; lines: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    setBusy(true);
    setReport(null);
    try {
      const text = await file.text();
      const { ok, data } = await fetchJson("/api/import", {
        method: "POST",
        headers: { "Content-Type": "text/csv" },
        body: text,
      });
      if (!ok) {
        setReport({ ok: false, lines: apiErrors(data, "The import was refused. Check the file and try again.") });
        return;
      }
      const bag = (typeof data === "object" && data !== null ? data : {}) as Record<string, unknown>;
      const lines: string[] = [];
      const imported = bag.imported ?? bag.inserted ?? bag.created ?? bag.count;
      const rejected = bag.rejected ?? bag.failed ?? bag.skipped;
      if (typeof imported === "number") lines.push(`${fmtNum(imported)} record(s) imported.`);
      if (typeof rejected === "number" && rejected > 0) lines.push(`${fmtNum(rejected)} row(s) rejected by validation.`);
      lines.push(...apiErrors(data, "").filter(Boolean));
      if (!lines.length) lines.push("Import finished. The register below has been refreshed.");
      setReport({ ok: true, lines });
      onImported();
    } catch {
      setReport({ ok: false, lines: ["Could not read or upload that file. Choose a CSV file and try again."] });
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div style={{ marginTop: "1.2rem" }}>
      <div className="field" style={{ maxWidth: "34rem" }}>
        <label htmlFor="csv-import">Import records from CSV (administrator)</label>
        <input
          id="csv-import"
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />
        <span className="hint">
          Every row is validated against rules R1–R8 before it is accepted. The
          validation report appears here.
        </span>
      </div>
      {busy && <p aria-live="polite">Validating and importing…</p>}
      {report && (
        <div className={`notice${report.ok ? "" : " is-error"}`} role={report.ok ? "status" : "alert"}>
          <strong>{report.ok ? "Import validation report" : "Import problem"}</strong>
          <ul>
            {report.lines.map((line, i) => (
              <li key={`${line}-${i}`}>{line}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
