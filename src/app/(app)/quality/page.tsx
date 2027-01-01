import Link from "next/link";
import QualityQueue from "@/components/QualityQueue";
import SectionHeading from "@/components/SectionHeading";
import { qualityLog, records, requireSession } from "@/components/server-data";
import { deriveIssues, fmtNum, severityTagClass } from "@/components/format";

export default async function QualityPage() {
  const session = await requireSession();
  const [open, flagged] = await Promise.all([
    qualityLog({ status: "open", page: 1, pageSize: 1000, sort: "severity", dir: "asc" }),
    records({ quality: "attention", page: 1, pageSize: 25 }, session.role),
  ]);

  return (
    <>
      <SectionHeading
        number="03"
        kicker="Quality Queue"
        title="Worst problems first"
        easyWords="Every open issue in one queue, most serious at the top. Select a batch, work through it, and jump straight to each record to fix it. Nothing here is hidden — if it is wrong, it is listed."
      />

      <p className="sub-note" aria-live="polite">
        <strong className="num">{fmtNum(open.total)}</strong> open issue
        {open.total === 1 ? "" : "s"} in the quality log
        {open.total > open.rows.length
          ? ` — showing the first ${fmtNum(open.rows.length)}; fix these and reload for the next batch.`
          : "."}{" "}
        The rules behind each issue are explained in the{" "}
        <Link href="/rules">Rules Register</Link>.
      </p>

      <QualityQueue entries={open.rows} />

      <h2 className="sub-head">Records currently failing checks</h2>
      <p className="sub-note">
        A live sample from the register itself — {fmtNum(flagged.total)} record
        {flagged.total === 1 ? "" : "s"} need attention in total.{" "}
        <Link href="/records?quality=attention">Open the full list →</Link>
      </p>
      {flagged.rows.length === 0 ? (
        <div className="state-box">
          <strong>No flagged records</strong>
          The register is currently clean, or live data is not loaded yet.
        </div>
      ) : (
        <div className="table-scroll">
          <table className="ledger">
            <thead>
              <tr>
                <th scope="col">Record</th>
                <th scope="col">Contact</th>
                <th scope="col">Problems named</th>
                <th scope="col">Fix</th>
              </tr>
            </thead>
            <tbody>
              {flagged.rows.map((r) => {
                const issues = deriveIssues(r);
                return (
                  <tr key={r.id}>
                    <td className="mono">
                      <Link className="row-link" href={`/records/${encodeURIComponent(r.id)}`}>
                        {r.id}
                      </Link>
                    </td>
                    <td>{r.contactName || "(no name)"}</td>
                    <td>
                      {issues.length ? (
                        issues.map((i) => (
                          <span key={`${i.ruleId}-${i.field}`} style={{ display: "block", marginBottom: "0.25rem" }}>
                            <span className={severityTagClass(i.severity)}>{i.ruleId}</span>{" "}
                            {i.message}
                          </span>
                        ))
                      ) : (
                        <span style={{ color: "var(--muted)" }}>
                          Flagged by the register — open the record for detail.
                        </span>
                      )}
                    </td>
                    <td>
                      <Link className="btn secondary small" href={`/records/${encodeURIComponent(r.id)}`}>
                        Fix record →
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
