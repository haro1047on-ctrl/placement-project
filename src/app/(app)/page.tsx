import Link from "next/link";
import ProofSheet, { SPECIMEN } from "@/components/ProofSheet";
import { metrics, records, requireSession } from "@/components/server-data";
import { fmtNum, fmtPct, pctValue, titleCase } from "@/components/format";

const SECTIONS = [
  { no: "02", href: "/records", title: "Records", desc: "Search, filter, sort and fix all 2,500 company records." },
  { no: "03", href: "/quality", title: "Quality Queue", desc: "Every open issue, worst first, with a fix link for each." },
  { no: "04", href: "/rules", title: "Rules Register", desc: "Rules R1–R8 in plain English, with live pass and fail counts." },
  { no: "05", href: "/atlas", title: "Dataset Atlas", desc: "Three linked datasets, a data dictionary and full data browser." },
  { no: "06", href: "/journey", title: "Journey & Evidence", desc: "September to December: problem, action, result — and nine learnings mapped." },
  { no: "07", href: "/portfolio", title: "Portfolio", desc: "Appendices A–I against learning outcomes and personal skills, honestly labelled." },
  { no: "08", href: "/presentation", title: "Presentation", desc: "The 10-minute guided video route, word for word." },
  { no: "09", href: "/audit", title: "Confidentiality & Audit", desc: "Masked contacts, roles, and proof of who changed what." },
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
        <div className="byline">
          <span>
            <span className="b-label">Prepared by</span>
            <strong>Maria Ajmal</strong>
          </span>
          <span>
            <span className="b-label">Placement role</span>
            Data Administrator, Ruman Residential Ltd
          </span>
          <span>
            <span className="b-label">Placement period</span>
            September – December 2026
          </span>
          <span>
            <span className="b-label">Assessment</span>
            PROM07 · MSc Applied Data Science with Placement
          </span>
        </div>

        <div className="hero-grid">
          <div className="score-block">
            <div className="score-numeral" aria-label={`Quality score ${fmtPct(m.qualityScore)}`}>
              {live && score > 0 ? Math.round(score) : "—"}
              <span className="score-unit"> / 100</span>
            </div>
            <p className="score-caption">
              <strong>The quality score</strong> for {fmtNum(m.totalRecords)} company
              records, checked against rules R1–R8. Completeness stands at{" "}
              <strong>{fmtPct(m.completeness)}</strong>. A record counts as clean when it passes the data rules R1–R7;
              the source-check (R8) is tracked separately as a process control.
            </p>
            <p className="easy-words" style={{ marginTop: "1.4rem" }}>
              <span className="easy-label">In easy words</span>
              Most records are good. The system finds the ones that are not — missing
              emails, duplicates, records nobody has checked — and puts them in a
              queue so they get fixed, worst first.
            </p>
            <div className="btn-row" style={{ marginTop: "1.6rem" }}>
              <Link className="btn" href="/quality">Work the Quality Queue</Link>
              <Link className="btn secondary" href="/records?quality=attention">
                See records needing attention
              </Link>
              <Link className="btn secondary" href="/presentation">
                Start the 10-minute presentation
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

      <section className="method-note" aria-labelledby="method-heading">
        <h3 id="method-heading">Methodology note</h3>
        <div>
          <p>
            <strong>What “clean” means.</strong> A record is clean when it passes
            rules R1–R7 in the <Link href="/rules">Rules Register</Link> — required
            fields present, valid email, phone and postcode-district formats, logical
            dates, no duplicate, and status and next action in agreement. Rule R8,
            checked against source, is a process control tracked separately.
          </p>
          <p>
            <strong>How the score is worked out.</strong> Quality score = 100 ×
            (0.6 × share of records passing R1–R7 + 0.4 × (1 − severity-weighted
            issue load)), with high issues weighted 3, medium 2 and low 1.
            Completeness is populated key fields divided by expected key fields.
            Both are live counts from the data, not estimates — fix a record and
            the numbers move.
          </p>
          <p>
            <strong>Dummy-data honesty.</strong> All 2,500 records, 4,200 documents
            and 650 quality entries are fictional, generated to model the kind of
            records work described in the placement logs. A deliberate share carry
            quality issues so the checking tools have real work to do. No real
            Ruman Residential Ltd data is included.
          </p>
        </div>
      </section>
    </>
  );
}
