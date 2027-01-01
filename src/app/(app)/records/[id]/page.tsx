import Link from "next/link";
import { notFound } from "next/navigation";
import RecordForm from "@/components/RecordForm";
import { recordDetail, recordFacets, requireSession } from "@/components/server-data";
import {
  RECORD_FIELDS,
  displayContact,
  severityTagClass,
  statusTagClass,
  titleCase,
} from "@/components/format";

export default async function RecordDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  const { id } = await params;
  const detail = await recordDetail(decodeURIComponent(id), session.role);
  if (!detail) notFound();
  const { record, issues, documents, log } = detail;
  const isAdmin = session.role === "administrator";
  const facets = isAdmin ? await recordFacets(session.role) : { statuses: [], categories: [] };

  const fieldValue = (key: string): React.ReactNode => {
    if (key === "sourceChecked") return record.sourceChecked ? "Yes" : "No";
    if (key === "email")
      return record.email
        ? displayContact(record.email, "email", session.role)
        : <span className="empty-val">missing — rule R1</span>;
    if (key === "phone")
      return record.phone
        ? displayContact(record.phone, "phone", session.role)
        : <span className="empty-val">missing — rule R1</span>;
    const value = String(record[key as keyof typeof record] ?? "");
    if (!value) return <span className="empty-val">blank</span>;
    if (key === "status") return <span className={statusTagClass(value)}>{titleCase(value)}</span>;
    return value;
  };

  return (
    <>
      <div className="section-head">
        <p className="kicker">Section 02 · Records · {record.id}</p>
        <h1>{record.contactName || record.id}</h1>
        <p className="easy-words">
          <span className="easy-label">In easy words</span>
          {issues.length === 0
            ? "This record passes every check and has been compared with its source. It can be trusted."
            : `This record has ${issues.length} problem${issues.length === 1 ? "" : "s"} to fix, named below. Fix ${issues.length === 1 ? "it" : "them"}, confirm the source-check, and save.`}
        </p>
        <div className="btn-row" style={{ marginTop: "1.2rem" }}>
          <Link className="btn secondary small" href="/records">← Back to the register</Link>
          <Link className="btn secondary small" href="/records?quality=attention">Records needing attention</Link>
          <Link className="btn secondary small" href="/quality">Quality Queue</Link>
        </div>
      </div>

      <div className="detail-grid">
        <section aria-labelledby="all-fields">
          <h2 className="sub-head" id="all-fields" style={{ marginTop: 0 }}>Every field, as held</h2>
          <dl className="field-register">
            {RECORD_FIELDS.map((f) => (
              <div className="fr-row" key={f.key}>
                <dt>{f.label}</dt>
                <dd>{fieldValue(f.key)}</dd>
              </div>
            ))}
          </dl>
          {record.sourceChecked && (
            <p style={{ marginTop: "1.4rem" }}>
              <span className="stamp" style={{ position: "static", display: "inline-block" }}>
                Source checked
                <small>{record.sourceCheckedDate || "against source"}</small>
              </span>
            </p>
          )}
        </section>

        <div>
          <section aria-labelledby="issues-heading">
            <h2 className="sub-head" id="issues-heading" style={{ marginTop: 0 }}>Checks on this record</h2>
            {issues.length === 0 ? (
              <div className="all-clear">
                <strong>All checks passed.</strong>
                <p style={{ margin: "0.3rem 0 0" }}>
                  Rules R1–R7 are satisfied, so it counts as clean in the quality
                  score, and rule R8 confirms it was checked against source.
                </p>
              </div>
            ) : (
              <ul className="issue-list">
                {issues.map((issue, i) => (
                  <li key={`${issue.ruleId}-${issue.field}-${i}`}>
                    <span className="issue-head">
                      <span className="issue-rule">{issue.ruleId}</span>
                      <span className={severityTagClass(issue.severity)}>{issue.severity}</span>
                      {issue.field && <span style={{ color: "var(--muted)" }}>{titleCase(issue.field)}</span>}
                    </span>
                    <span>{issue.message || "This field needs attention."}</span>
                    <Link href="/rules">Why this rule matters →</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="linked-docs">
            <h2 className="sub-head" id="linked-docs">Linked documents</h2>
            {documents.length === 0 ? (
              <p className="sub-note">
                No documents are linked to this record yet
                {record.documentRef ? ` (reference ${record.documentRef} is held on the record)` : ""}.
                Every record should show its evidence — browse the{" "}
                <Link href="/atlas?dataset=documents">Documents Register</Link>.
              </p>
            ) : (
              <div className="table-scroll">
                <table className="ledger">
                  <thead>
                    <tr><th>Document</th><th>Type</th><th>Filed</th><th>Verification</th></tr>
                  </thead>
                  <tbody>
                    {documents.map((d) => (
                      <tr key={d.id}>
                        <td className="mono">{d.id}<br /><span style={{ color: "var(--muted)" }}>{d.fileName}</span></td>
                        <td>{titleCase(d.documentType)}</td>
                        <td className="num">{d.dateFiled}</td>
                        <td><span className={statusTagClass(d.verificationStatus)}>{titleCase(d.verificationStatus)}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section aria-labelledby="quality-history">
            <h2 className="sub-head" id="quality-history">Quality history</h2>
            {log.length === 0 ? (
              <p className="sub-note">No quality-log entries for this record.</p>
            ) : (
              <div className="table-scroll">
                <table className="ledger">
                  <thead>
                    <tr><th>Entry</th><th>Rule</th><th>Severity</th><th>Status</th><th>Action taken</th></tr>
                  </thead>
                  <tbody>
                    {log.map((e) => (
                      <tr key={e.id}>
                        <td className="mono">{e.id}<br /><span style={{ color: "var(--muted)" }}>{e.detectedDate}</span></td>
                        <td className="mono">{e.ruleId}</td>
                        <td><span className={severityTagClass(e.severity)}>{titleCase(e.severity)}</span></td>
                        <td><span className={statusTagClass(e.status)}>{titleCase(e.status)}</span></td>
                        <td>{e.actionTaken || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>

      <section aria-labelledby="edit-heading" style={{ marginTop: "3rem" }}>
        <h2 className="sub-head" id="edit-heading">
          {isAdmin ? "Fix or edit this record" : "Editing is administrator-only"}
        </h2>
        {isAdmin ? (
          <>
            <p className="sub-note">
              Correct the fields against the source document. Validation runs as you
              save, the server checks again, and the three-point source-check must be
              confirmed every time.
            </p>
            <RecordForm
              mode="edit"
              initial={record}
              categories={facets.categories}
              statuses={facets.statuses}
            />
          </>
        ) : (
          <p className="sub-note">
            You are signed in as a viewer, so contact details are masked and this
            record cannot be changed. Sign in as an administrator to fix it. This
            separation is the confidentiality control working as intended.
          </p>
        )}
      </section>
    </>
  );
}
