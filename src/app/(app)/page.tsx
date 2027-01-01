import Link from "next/link";
import ProofSheet, { SPECIMEN } from "@/components/ProofSheet";
import { metrics, records, requireSession } from "@/components/server-data";
import { fmtNum, fmtPct, pctValue, titleCase } from "@/components/format";

const SECTIONS = [
  { no: "02", href: "/records", title: "Records", desc: "Search, filter, sort and fix all 2,500 company records." },
  { no: "03", href: "/quality", title: "Quality Queue", desc: "Every open issue, worst first, with a fix link for each." },
  { no: "04", href: "/rules", title: "Rules Register", desc: "Rules R1–R8 in plain English, with live pass and fail counts." },
  { no: "05", href: "/atlas", title: "Dataset Atlas", desc: "Three linked datasets, a data dictionary and full data browser." },
  { no: "06", href: "/audit", title: "Confidentiality & Audit", desc: "Masked contacts, roles and the audit trail." },
];

function Breakdown({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; count: number }[];
}) {
  if (!rows.length) return null;
  const max = Math.max(...rows.map((r) => r.count), 1);
  return (
    <div className="breakdown">
      <h3>{title}</h3>
      <ul>
        {rows.slice(0, 8).map((r) => (
          <li key={r.label}>
            <span>{titleCase(r.label)}</span>
            <span className="bar-wrap" aria-hidden="true">
              <span className="bar" style={{ width: `${Math.round((r.count / max) * 100)}%` }} />
            </span>
            <span className="count">{fmtNum(r.count)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function OverviewPage() {
  const session = await requireSession();
  const [{ data: m, live }, flagged] = await Promise.all([
    metrics(),
    records({ quality: "attention", page: 1, pageSize: 25 }, session.role),
  ]);
  // Prefer a flagged record that is already source-checked, so the proof
  // sheet shows both the circled defect and the stamp in its final state.
  const proof =
    flagged.rows.find((r) => r.sourceChecked && !r.email) ??
    flagged.rows.find((r) => r.sourceChecked) ??
    flagged.rows[0] ??
    SPECIMEN;
  const proofLive = flagged.rows.length > 0;
  const score = pctValue(m.qualityScore);

  return (
    <>
      <section className="hero" aria-labelledby="hero-heading">
        <p className="hero-eyebrow">
          <span>Section 01 · Overview</span>
          <span className="sep" aria-hidden="true">/</span>
          <span>The Checked Register</span>
          <span className="sep" aria-hidden="true">/</span>
          <span>{live ? "Live counts from the register" : "Sample dataset"}</span>
        </p>
        <h1 id="hero-heading">
          Reliable records. <em>Ready for analysis.</em>
        </h1>

        <div className="hero-grid">
          <div className="score-block">
            <div className="score-numeral" aria-label={`Quality score ${fmtPct(m.qualityScore)}`}>
              {live && score > 0 ? Math.round(score) : "—"}
              <span className="score-unit"> / 100</span>
            </div>
            <p className="score-caption">
              Quality score for {fmtNum(m.totalRecords)} records checked against
              rules R1–R8. Completeness: <strong>{fmtPct(m.completeness)}</strong>.
            </p>
            <div className="btn-row" style={{ marginTop: "1.6rem" }}>
              <Link className="btn" href="/quality">Work the Quality Queue</Link>
              <Link className="btn secondary" href="/records?quality=attention">
                See records needing attention
              </Link>
            </div>
          </div>
          <ProofSheet record={proof} role={session.role} live={proofLive} />
        </div>

        <div className="ledger-strip" role="list" aria-label="Register totals">
          <div className="cell" role="listitem">
            <span className="cell-label">Company records</span>
            <strong>{fmtNum(m.totalRecords)}</strong>
            <span className="cell-note">fictional sample records</span>
          </div>
          <div className="cell" role="listitem">
            <span className="cell-label">Clean records</span>
            <strong>{fmtNum(m.cleanRecords)}</strong>
            <span className="cell-note">passes rules R1–R7</span>
          </div>
          <div className="cell is-alert" role="listitem">
            <span className="cell-label">Needing attention</span>
            <strong>{fmtNum(m.needingAttention)}</strong>
            <span className="cell-note">
              <Link href="/records?quality=attention">open the list →</Link>
            </span>
          </div>
          <div className="cell is-alert" role="listitem">
            <span className="cell-label">Open issues</span>
            <strong>{fmtNum(m.openIssues)}</strong>
            <span className="cell-note">
              across {fmtNum(m.totalDocuments)} documents · {fmtNum(m.totalLogEntries)} log entries
            </span>
          </div>
        </div>

        {(m.issueBreakdown.length > 0 || m.statusBreakdown.length > 0 || m.monthBreakdown.length > 0) && (
          <div className="breakdown-grid">
            <Breakdown title="Issues by type" rows={m.issueBreakdown.map((r) => ({ label: r.type, count: r.count }))} />
            <Breakdown title="Records by status" rows={m.statusBreakdown.map((r) => ({ label: r.status, count: r.count }))} />
            <Breakdown title="Records by month received" rows={m.monthBreakdown.map((r) => ({ label: r.month, count: r.count }))} />
          </div>
        )}
      </section>

      <nav className="section-index" aria-label="Sections of this register">
        {SECTIONS.map((s) => (
          <Link key={s.href} href={s.href}>
            <span className="idx-no">{s.no}</span>
            <span>
              <span className="idx-title">{s.title}</span>
              <span className="idx-desc">{s.desc}</span>
            </span>
            <span className="idx-arrow" aria-hidden="true">→</span>
          </Link>
        ))}
      </nav>

      <p className="sub-note" style={{ marginTop: "2rem" }}>
        A record is clean when it passes rules R1–R7; R8 (source-checked) is
        tracked separately. Sample data is fictional.
      </p>
    </>
  );
}
