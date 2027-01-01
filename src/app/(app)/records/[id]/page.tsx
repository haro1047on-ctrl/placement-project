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
        <p className="subtitle">
          {issues.length === 0
            ? "Passes every check."
            : `${issues.length} problem${issues.length === 1 ? "" : "s"} to fix.`}
        </p>
        <div className="btn-row" style={{ marginTop: "1.2rem" }}>
          <Link className="btn secondary small" href="/records">← Back to the register</Link>
          <Link className="btn secondary small" href="/records?quality=attention">Records needing attention</Link>
          <Link className="btn secondary small" href="/quality">Quality Queue</Link>
        </div>
      </div>

      <div className="detail-grid">
        <section aria-labelledby="all-fields">
          <h2 className="sub-head" id="all-fields" style={{ marginTop: 0 }}>Record fields</h2>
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
                No linked documents. <Link href="/atlas?dataset=documents">Documents Register</Link>.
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
              Validation runs on save; source-check confirmation is required.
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
            Viewers have masked contacts and read-only access.
          </p>
        )}
      </section>
    </>
  );
}
