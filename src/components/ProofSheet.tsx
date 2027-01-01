import Link from "next/link";
import type { CompanyRecord, Role } from "@/lib/types";
import { displayContact, titleCase } from "./format";

/** A flagged record presented as a proof sheet: the missing email is circled
 *  in correction red, margin notes cite the rules, and the teal SOURCE
 *  CHECKED stamp sits in its final visible state (animation is enhancement
 *  only and disabled under prefers-reduced-motion). */

export const SPECIMEN: CompanyRecord = {
  id: "REC-SPECIMEN",
  category: "Landlord",
  contactName: "Specimen record",
  email: "",
  phone: "07700 900123",
  area: "Sunderland",
  postcodeDistrict: "SR1",
  status: "In progress",
  priority: "High",
  sourceChannel: "Email",
  dateReceived: "2026-10-14",
  lastUpdated: "2026-10-15",
  assignedTo: "M. Ajmal",
  documentRef: "DOC-SPECIMEN",
  sourceChecked: true,
  sourceCheckedDate: "2026-10-15",
  confidentiality: "Internal",
  nextAction: "Request missing email",
  notes: "Specimen shown when no live flagged record is available.",
};

export default function ProofSheet({
  record,
  role,
  live,
}: {
  record: CompanyRecord;
  role: Role;
  live: boolean;
}) {
  const emailMissing = !record.email;
  return (
    <figure className="proof-sheet" aria-label="Proof sheet for a flagged record">
      <div className="proof-head">
        <span className="proof-title">Proof sheet — one record, checked</span>
        <span className="proof-ref">{record.id}</span>
      </div>
      <div className="proof-row">
        <span className="p-label">Contact</span>
        <span className="p-value">{record.contactName || "—"}</span>
        <span className="p-note">{titleCase(record.category)}</span>
      </div>
      <div className={`proof-row${emailMissing ? " is-missing" : ""}`}>
        <span className="p-label">Email</span>
        <span className="p-value">
          {emailMissing ? (
            <span className="circled">missing</span>
          ) : (
            displayContact(record.email, "email", role)
          )}
        </span>
        <span className="p-note">{emailMissing ? "R1 — required, and missing" : "R2 — format valid"}</span>
      </div>
      <div className="proof-row">
        <span className="p-label">Phone</span>
        <span className="p-value">
          {record.phone ? displayContact(record.phone, "phone", role) : "—"}
        </span>
        <span className="p-note">{record.phone ? "R3 — format valid" : "R1 — required, and missing"}</span>
      </div>
      <div className="proof-row">
        <span className="p-label">Status</span>
        <span className="p-value">{titleCase(record.status)}</span>
        <span className="p-note">{record.nextAction ? `Next: ${record.nextAction}` : "R7 — no next action"}</span>
      </div>
      <div className="proof-row">
        <span className="p-label">Document</span>
        <span className="p-value mono">{record.documentRef || "—"}</span>
        <span className="p-note">evidence filed</span>
      </div>
      <div className="proof-row">
        <span className="p-label">Source check</span>
        <span className="p-value">
          {record.sourceChecked
            ? `Checked ${record.sourceCheckedDate || ""}`.trim()
            : "Not yet checked"}
        </span>
        <span className="p-note">R8 — compared with source</span>
      </div>

      {record.sourceChecked && (
        <div className="stamp" aria-label="Stamped: source checked">
          Source checked
          <small>{record.sourceCheckedDate || "against source"}</small>
        </div>
      )}

      <figcaption className="proof-foot">
        {live ? (
          <>
            A real flagged record from the register, exactly as the checks see it.{" "}
            <Link href={`/records/${encodeURIComponent(record.id)}`}>
              Open this record and fix it →
            </Link>
          </>
        ) : (
          <>
            Specimen proof sheet — sign in with live data to see a flagged record
            from the register itself.{" "}
            <Link href="/records?quality=attention">See records needing attention →</Link>
          </>
        )}
      </figcaption>
    </figure>
  );
}
