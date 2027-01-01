import Link from "next/link";
import ResetDemo from "@/components/ResetDemo";
import SectionHeading from "@/components/SectionHeading";
import { audit, requireSession, storeMode } from "@/components/server-data";
import { fmtNum, titleCase } from "@/components/format";

export default async function AuditPage() {
  const session = await requireSession();
  const [entries, mode] = await Promise.all([audit(100), storeMode()]);
  const isAdmin = session.role === "administrator";

  return (
    <>
      <SectionHeading
        number="06"
        kicker="Confidentiality & Audit"
        title="Who sees what — and proof"
        subtitle="Masked contacts for viewers; every change audited."
      />

      <div className="breakdown-grid" style={{ marginTop: 0 }}>
        <div className="breakdown">
          <h3>Administrator</h3>
          <ul>
            <li><span>Sees full contact details</span></li>
            <li><span>Adds and fixes records</span></li>
            <li><span>Imports CSV, exports clean data</span></li>
            <li><span>Resets the demo dataset</span></li>
          </ul>
        </div>
        <div className="breakdown">
          <h3>Viewer</h3>
          <ul>
            <li><span>Contacts masked — a•••@example.co.uk</span></li>
            <li><span>Browse, search and read only</span></li>
            <li><span>Cannot add, edit or import</span></li>
            <li><span>Masking enforced on the server</span></li>
          </ul>
        </div>
        <div className="breakdown">
          <h3>Everyone</h3>
          <ul>
            <li><span>Fictional sample data only</span></li>
            <li><span>Outward postcode districts, never full addresses</span></li>
            <li><span>Confidentiality marked on every record</span></li>
            <li><span>Current mode: {mode.demo ? "Demo mode · sample data" : mode.label}</span></li>
          </ul>
        </div>
      </div>

      <p className="sub-note" style={{ marginTop: "1.6rem" }}>
        You are signed in as <strong>{session.username}</strong> (
        {isAdmin ? "Administrator" : "Viewer"}).{" "}
        {isAdmin
          ? "Sign out and back in as the viewer to see masking working."
          : "Notice the masked contacts in the Records register — that is this control working."}{" "}
        <Link href="/records">Open the register →</Link>
      </p>

      <h2 className="sub-head">Audit trail</h2>
      <p className="sub-note">
        Most recent {fmtNum(Math.min(entries.length, 100))} actions, newest first.
      </p>
      {entries.length === 0 ? (
        <div className="state-box">
          <strong>No audit entries yet</strong>
          Sign-ins, fixes, imports, exports and resets will appear here.
        </div>
      ) : (
        <div className="table-scroll">
          <table className="ledger">
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Who</th>
                <th scope="col">Role</th>
                <th scope="col">Action</th>
                <th scope="col">Detail</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td className="num">{entry.at}</td>
                  <td><strong>{entry.actor}</strong></td>
                  <td>{titleCase(entry.role)}</td>
                  <td>{titleCase(entry.action)}</td>
                  <td>{entry.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="sub-head">Reset sample data</h2>
      <p className="sub-note">
        Restore the original sample dataset (2,500 records, 4,200 documents,
        650 quality entries).
      </p>
      {isAdmin ? (
        <ResetDemo />
      ) : (
        <p className="sub-note">
          Resetting is an administrator action. Sign in as an administrator to use it.
        </p>
      )}
    </>
  );
}
