"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { QualityLogRow } from "@/lib/types";
import { fmtNum, severityTagClass, statusTagClass, titleCase } from "./format";

const SEVERITY_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };

export default function QualityQueue({ entries }: { entries: QualityLogRow[] }) {
  const sorted = useMemo(
    () =>
      [...entries].sort((a, b) => {
        const bySeverity =
          (SEVERITY_ORDER[a.severity.toLowerCase()] ?? 4) -
          (SEVERITY_ORDER[b.severity.toLowerCase()] ?? 4);
        if (bySeverity !== 0) return bySeverity;
        return a.detectedDate.localeCompare(b.detectedDate);
      }),
    [entries],
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [reviewed, setReviewed] = useState<Set<string>>(new Set());

  const toggle = (set: Set<string>, id: string, apply: (s: Set<string>) => void) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    apply(next);
  };

  const allSelected = sorted.length > 0 && selected.size === sorted.length;
  const progress = sorted.length ? Math.round((reviewed.size / sorted.length) * 100) : 0;

  if (!sorted.length) {
    return (
      <div className="state-box">
        <strong>The queue is clear</strong>
        No open quality issues are waiting. Every record currently passes, or the
        log has not been loaded yet — check the Records register to confirm.
      </div>
    );
  }

  return (
    <div>
      <div className="progress-line">
        <strong className="num">
          {fmtNum(reviewed.size)} of {fmtNum(sorted.length)} reviewed this session ({progress}%)
        </strong>
        <div
          className="progress-track"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Queue review progress"
        >
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <button
          type="button"
          className="btn secondary small"
          disabled={selected.size === 0}
          onClick={() => {
            setReviewed((prev) => new Set([...prev, ...selected]));
            setSelected(new Set());
          }}
        >
          Mark selected reviewed ({fmtNum(selected.size)})
        </button>
        <button
          type="button"
          className="btn secondary small"
          onClick={() => setSelected(allSelected ? new Set() : new Set(sorted.map((e) => e.id)))}
        >
          {allSelected ? "Clear selection" : "Select all shown"}
        </button>
      </div>
      <p className="sub-note">
        Review progress is for this working session. An issue only leaves the queue
        for good when its record is fixed and saved through the source-check.
      </p>

      <div className="table-scroll">
        <table className="ledger">
          <caption>
            {fmtNum(sorted.length)} open issue{sorted.length === 1 ? "" : "s"}, most
            serious first, oldest first within each severity.
          </caption>
          <thead>
            <tr>
              <th scope="col"><span className="sr-only" style={{ position: "absolute", left: "-9999px" }}>Select</span></th>
              <th scope="col">Severity</th>
              <th scope="col">Issue</th>
              <th scope="col">Record</th>
              <th scope="col">Rule</th>
              <th scope="col">Detected</th>
              <th scope="col">Status</th>
              <th scope="col">Fix</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((e) => (
              <tr key={e.id} style={reviewed.has(e.id) ? { opacity: 0.55 } : undefined}>
                <td>
                  <input
                    type="checkbox"
                    checked={selected.has(e.id)}
                    onChange={() => toggle(selected, e.id, setSelected)}
                    aria-label={`Select issue ${e.id} on record ${e.recordId}`}
                    style={{ width: "1.15rem", height: "1.15rem", accentColor: "var(--teal)" }}
                  />
                </td>
                <td><span className={severityTagClass(e.severity)}>{titleCase(e.severity)}</span></td>
                <td>
                  <strong>{titleCase(e.entryType)}</strong>
                  {e.fieldAffected && (
                    <>
                      <br />
                      <span style={{ color: "var(--muted)", fontSize: "0.88rem" }}>
                        Field: {titleCase(e.fieldAffected)}
                      </span>
                    </>
                  )}
                  {reviewed.has(e.id) && (
                    <>
                      <br />
                      <span className="tag ok">Reviewed</span>
                    </>
                  )}
                </td>
                <td className="mono">
                  <Link className="row-link" href={`/records/${encodeURIComponent(e.recordId)}`}>
                    {e.recordId}
                  </Link>
                </td>
                <td className="mono">{e.ruleId}</td>
                <td className="num">
                  {e.detectedDate}
                  <br />
                  <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>{e.detectedBy}</span>
                </td>
                <td><span className={statusTagClass(e.status)}>{titleCase(e.status)}</span></td>
                <td>
                  <Link className="btn secondary small" href={`/records/${encodeURIComponent(e.recordId)}`}>
                    Fix record →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
