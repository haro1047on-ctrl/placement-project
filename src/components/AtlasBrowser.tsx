"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Role } from "@/lib/types";
import {
  DOCUMENT_FIELDS,
  LOG_FIELDS,
  RECORD_FIELDS,
  apiErrors,
  asPaged,
  displayContact,
  fetchJson,
  fmtNum,
  severityTagClass,
  statusTagClass,
  titleCase,
} from "./format";

export type DatasetKey = "records" | "documents" | "log";

const DATASETS: {
  key: DatasetKey;
  label: string;
  endpoint: string;
  fields: { key: string; label: string }[];
}[] = [
  {
    key: "records",
    label: "Company Records",
    endpoint: "/api/records",
    fields: RECORD_FIELDS.filter((f) =>
      ["id", "contactName", "category", "email", "phone", "status", "dateReceived", "sourceChecked"].includes(f.key),
    ),
  },
  {
    key: "documents",
    label: "Documents Register",
    endpoint: "/api/documents",
    fields: DOCUMENT_FIELDS.filter((f) =>
      ["id", "recordId", "documentType", "fileName", "format", "dateFiled", "verificationStatus"].includes(f.key),
    ),
  },
  {
    key: "log",
    label: "Quality & Change Log",
    endpoint: "/api/log",
    fields: LOG_FIELDS.filter((f) =>
      ["id", "recordId", "entryType", "fieldAffected", "severity", "ruleId", "status", "detectedDate"].includes(f.key),
    ),
  },
];

const PAGE_SIZE = 25;
type Row = Record<string, unknown>;

export default function AtlasBrowser({
  initialDataset,
  role,
}: {
  initialDataset: DatasetKey;
  role: Role;
}) {
  const [dataset, setDataset] = useState<DatasetKey>(initialDataset);
  const [searchText, setSearchText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const active = DATASETS.find((d) => d.key === dataset) ?? DATASETS[0];

  const load = useCallback(async () => {
    const mySeq = ++seq.current;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
    if (q) params.set("q", q);
    try {
      const { ok, data } = await fetchJson(`${active.endpoint}?${params.toString()}`);
      if (mySeq !== seq.current) return;
      if (!ok) {
        setError(apiErrors(data, "This dataset could not be loaded.")[0]);
        setRows([]);
        return;
      }
      const paged = asPaged<Row>(data, page, PAGE_SIZE);
      setRows(paged.rows);
      setTotal(paged.total);
      setPages(paged.pages);
    } catch {
      if (mySeq === seq.current) setError("Could not reach the dataset service. Try again.");
    } finally {
      if (mySeq === seq.current) setLoading(false);
    }
  }, [active.endpoint, page, q]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(searchText);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchText]);

  const cell = (row: Row, key: string): React.ReactNode => {
    const raw = row[key];
    if (key === "sourceChecked") return raw === true ? "Yes" : "No";
    if (raw === null || raw === undefined || raw === "")
      return <span style={{ color: "var(--red)", fontStyle: "italic" }}>blank</span>;
    const value = String(raw);
    if (key === "email") return displayContact(value, "email", role);
    if (key === "phone") return displayContact(value, "phone", role);
    if (key === "severity") return <span className={severityTagClass(value)}>{titleCase(value)}</span>;
    if (key === "status" || key === "verificationStatus")
      return <span className={statusTagClass(value)}>{titleCase(value)}</span>;
    if (key === "id" && dataset === "records")
      return (
        <Link className="row-link mono" href={`/records/${encodeURIComponent(value)}`}>
          {value}
        </Link>
      );
    if (key === "recordId")
      return (
        <Link className="row-link mono" href={`/records/${encodeURIComponent(value)}`}>
          {value}
        </Link>
      );
    return value;
  };

  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, page * PAGE_SIZE);

  return (
    <div>
      <div className="tabs" role="tablist" aria-label="Datasets">
        {DATASETS.map((d) => (
          <button
            key={d.key}
            type="button"
            role="tab"
            aria-selected={dataset === d.key}
            onClick={() => {
              setDataset(d.key);
              setPage(1);
              window.history.replaceState(null, "", `/atlas?dataset=${d.key}`);
            }}
          >
            {d.label}
          </button>
        ))}
      </div>

      <div className="toolbar">
        <div className="field grow">
          <label htmlFor="atlas-search">Search {active.label}</label>
          <input
            id="atlas-search"
            type="search"
            placeholder="Search this dataset…"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>
        <div className="field">
          <span className="field-label">Export {active.label}</span>
          <div className="btn-row">
            <a className="btn secondary small" href={`/api/export?dataset=${dataset}`}>
              CSV — full
            </a>
            {dataset === "records" && (
              <a className="btn secondary small" href="/api/export?dataset=records&clean=1">
                CSV — clean only
              </a>
            )}
          </div>
        </div>
      </div>

      <p className="sub-note" style={{ marginTop: "1rem" }} aria-live="polite">
        {loading
          ? `Loading ${active.label}…`
          : `${fmtNum(total)} row${total === 1 ? "" : "s"} in ${active.label}${q ? ` matching “${q}”` : ""}.`}
      </p>

      {error ? (
        <div className="state-box is-error" role="alert">
          <strong>Dataset could not be loaded</strong>
          {error}{" "}
          <button type="button" className="btn secondary small" onClick={() => void load()}>
            Try again
          </button>
        </div>
      ) : rows.length === 0 && !loading ? (
        <div className="state-box">
          <strong>No rows match</strong>
          Nothing in {active.label} matches this search. Clear the search to browse
          the full dataset.
        </div>
      ) : (
        <div className="table-scroll">
          <table className="ledger">
            <caption className="num">
              {active.label}: showing {fmtNum(from)}–{fmtNum(to)} of {fmtNum(total)} rows.
            </caption>
            <thead>
              <tr>
                {active.fields.map((f) => (
                  <th key={f.key} scope="col">{f.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={String(row.id ?? i)}>
                  {active.fields.map((f) => (
                    <td key={f.key} className={f.key === "id" || f.key === "recordId" ? "mono" : undefined}>
                      {cell(row, f.key)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="pagination">
        <span className="counts">
          Page <strong>{fmtNum(page)}</strong> of <strong>{fmtNum(pages)}</strong> ·{" "}
          <strong>{fmtNum(from)}–{fmtNum(to)}</strong> of <strong>{fmtNum(total)}</strong> rows
        </span>
        <span className="page-btns">
          <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>
            ← Previous
          </button>
          <button type="button" disabled={page >= pages || loading} onClick={() => setPage((p) => Math.min(pages, p + 1))}>
            Next →
          </button>
        </span>
      </div>
    </div>
  );
}
