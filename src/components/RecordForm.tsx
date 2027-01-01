"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CompanyRecord, SourceCheck } from "@/lib/types";
import { apiErrors, fetchJson, titleCase } from "./format";

const EMPTY: CompanyRecord = {
  id: "", category: "", contactName: "", email: "", phone: "", area: "",
  postcodeDistrict: "", status: "", priority: "Medium", sourceChannel: "",
  dateReceived: "", lastUpdated: "", assignedTo: "", documentRef: "",
  sourceChecked: false, sourceCheckedDate: "", confidentiality: "Internal",
  nextAction: "", notes: "",
};

const PRIORITIES = ["High", "Medium", "Low"];
const CONFIDENTIALITY = ["Internal", "Confidential", "Restricted", "Public"];

export default function RecordForm({
  mode,
  initial,
  categories = [],
  statuses = [],
}: {
  mode: "create" | "edit";
  initial?: CompanyRecord;
  categories?: string[];
  statuses?: string[];
}) {
  const router = useRouter();
  const [form, setForm] = useState<CompanyRecord>({ ...EMPTY, ...(initial ?? {}) });
  const [check, setCheck] = useState<SourceCheck>({
    checkedAgainstSource: false,
    comparedRelated: false,
    savedCorrectPlace: false,
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const set = (key: keyof CompanyRecord, value: string | boolean) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  function validate(): { errors: Record<string, string>; warnings: string[] } {
    const errors: Record<string, string> = {};
    const warns: string[] = [];
    if (!form.contactName.trim()) errors.contactName = "Contact name is required (R1).";
    if (!form.category.trim()) errors.category = "Category is required (R1).";
    if (!form.status.trim()) errors.status = "Status is required (R1).";
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      errors.email = "This email does not look valid — check it against the source (R2).";
    if (!form.email.trim()) errors.email = "Email is a required field (R1).";
    if (form.phone && form.phone.replace(/\D/g, "").length < 7)
      errors.phone = "This phone number is too short to dial (R3).";
    if (!form.phone.trim()) errors.phone = "Phone is a required field (R1).";
    if (!form.email.trim() && !form.phone.trim())
      errors.email = "A record needs both an email and a phone number (R1).";
    if (!form.area.trim()) errors.area = "Area is required (R1).";
    if (!form.postcodeDistrict.trim()) errors.postcodeDistrict = "Postcode district is required (R1).";
    else if (!/^[A-Z]{1,2}\d[A-Z\d]?$/i.test(form.postcodeDistrict.trim()))
      errors.postcodeDistrict = "Store the outward district only, e.g. SR1 (R4).";
    if (!form.assignedTo.trim()) errors.assignedTo = "Assigned to is required (R1).";
    if (form.dateReceived && form.lastUpdated && form.lastUpdated < form.dateReceived)
      errors.lastUpdated = "Last updated cannot be before the date received (R5).";
    if (!form.documentRef.trim()) warns.push("No linked document reference — the record will have no filed evidence.");
    if (!form.nextAction.trim() && !/complete|closed/i.test(form.status))
      errors.nextAction = "Open records need a next action (R1, R7).";
    return { errors, warnings: warns };
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setServerErrors([]);
    setSaved(false);
    const { errors, warnings: warns } = validate();
    setFieldErrors(errors);
    setWarnings(warns);
    if (Object.keys(errors).length) {
      setServerErrors(["Please fix the highlighted fields before saving."]);
      return;
    }
    if (!check.checkedAgainstSource || !check.comparedRelated || !check.savedCorrectPlace) {
      setServerErrors([
        "The three-point source-check is mandatory. Confirm all three points before saving — this is rule R8.",
      ]);
      document.getElementById("source-check")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setBusy(true);
    const today = new Date().toISOString().slice(0, 10);
    const record: CompanyRecord = {
      ...form,
      sourceChecked: true,
      sourceCheckedDate: form.sourceCheckedDate || today,
      lastUpdated: form.lastUpdated || today,
      dateReceived: form.dateReceived || today,
    };
    try {
      const url = mode === "create" ? "/api/records" : `/api/records/${encodeURIComponent(form.id)}`;
      const { ok, data } = await fetchJson(url, {
        method: mode === "create" ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ record, sourceCheck: check }),
      });
      if (!ok) {
        setServerErrors(apiErrors(data, "The server refused this record. Nothing was saved."));
        return;
      }
      const bag = (typeof data === "object" && data !== null ? data : {}) as Record<string, unknown>;
      const savedRecord = (typeof bag.record === "object" && bag.record !== null
        ? (bag.record as Record<string, unknown>)
        : bag) as Record<string, unknown>;
      const savedId = typeof savedRecord.id === "string" && savedRecord.id ? savedRecord.id : form.id;
      setSaved(true);
      router.push(savedId ? `/records/${encodeURIComponent(savedId)}` : "/records");
      router.refresh();
    } catch {
      setServerErrors(["Could not reach the server. Nothing was saved — try again."]);
    } finally {
      setBusy(false);
    }
  }

  const text = (
    key: keyof CompanyRecord,
    label: string,
    opts: { type?: string; hint?: string; full?: boolean; readOnly?: boolean; placeholder?: string } = {},
  ) => (
    <div className={`field${opts.full ? " full" : ""}`} key={key}>
      <label htmlFor={`field-${key}`}>{label}</label>
      <input
        id={`field-${key}`}
        type={opts.type ?? "text"}
        value={String(form[key] ?? "")}
        readOnly={opts.readOnly}
        placeholder={opts.placeholder}
        aria-invalid={fieldErrors[key] ? true : undefined}
        aria-describedby={fieldErrors[key] ? `err-${key}` : undefined}
        onChange={(e) => set(key, e.target.value)}
      />
      {opts.hint && <span className="hint">{opts.hint}</span>}
      {fieldErrors[key] && (
        <span className="error-text" id={`err-${key}`} role="alert">{fieldErrors[key]}</span>
      )}
    </div>
  );

  const select = (
    key: keyof CompanyRecord,
    label: string,
    options: string[],
    allowBlank = true,
  ) => {
    const current = String(form[key] ?? "");
    const all = [...new Set([current, ...options].filter(Boolean))];
    return (
      <div className="field" key={key}>
        <label htmlFor={`field-${key}`}>{label}</label>
        <select
          id={`field-${key}`}
          value={current}
          aria-invalid={fieldErrors[key] ? true : undefined}
          onChange={(e) => set(key, e.target.value)}
        >
          {allowBlank && <option value="">Choose…</option>}
          {all.map((o) => (
            <option key={o} value={o}>{titleCase(o)}</option>
          ))}
        </select>
        {fieldErrors[key] && <span className="error-text" role="alert">{fieldErrors[key]}</span>}
      </div>
    );
  };

  const checkRow = (
    key: keyof SourceCheck,
    title: string,
    detail: string,
  ) => (
    <label className="check-row" key={key}>
      <input
        type="checkbox"
        checked={check[key]}
        onChange={(e) => setCheck((prev) => ({ ...prev, [key]: e.target.checked }))}
      />
      <span className="check-text">
        <strong>{title}</strong>
        <span>{detail}</span>
      </span>
    </label>
  );

  return (
    <form onSubmit={submit} noValidate>
      {serverErrors.length > 0 && (
        <div className="notice is-error" role="alert">
          <strong>Not saved yet</strong>
          <ul>
            {serverErrors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      {warnings.length > 0 && (
        <div className="notice" role="status">
          <strong>Worth checking</strong>
          <ul>
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}
      {saved && (
        <div className="notice" role="status">
          <strong>Saved.</strong> Taking you to the record…
        </div>
      )}

      <div className="form-grid">
        {mode === "edit"
          ? text("id", "Record ID", { readOnly: true, hint: "The ID never changes." })
          : text("id", "Record ID (optional)", { placeholder: "Leave blank to generate one", hint: "Leave blank and the system will assign the next ID." })}
        {text("contactName", "Contact name *")}
        {categories.length
          ? select("category", "Category *", categories)
          : text("category", "Category *", { placeholder: "e.g. Landlord, Tenant, Contractor" })}
        {statuses.length
          ? select("status", "Status *", statuses)
          : text("status", "Status *", { placeholder: "e.g. In progress, Complete" })}
        {text("email", "Email", { type: "email", hint: "Rules R1–R2 — required, and must be a valid format." })}
        {text("phone", "Phone", { type: "tel", hint: "Rules R1 and R3 — required UK format; fictional ranges only in this sample." })}
        {text("area", "Area")}
        {text("postcodeDistrict", "Postcode district", { hint: "Rule R4 — outward district only, e.g. SR1, never a full address." })}
        {select("priority", "Priority", PRIORITIES, false)}
        {text("sourceChannel", "Source channel", { placeholder: "e.g. Email, Phone, Letter" })}
        {text("dateReceived", "Date received", { type: "date" })}
        {text("lastUpdated", "Last updated", { type: "date" })}
        {text("assignedTo", "Assigned to")}
        {text("documentRef", "Document reference", { hint: "Links to the Documents Register — the filed evidence." })}
        {select("confidentiality", "Confidentiality", CONFIDENTIALITY, false)}
        {text("sourceCheckedDate", "Source-check date", { type: "date", hint: "Set to today on save if left blank." })}
        {text("nextAction", "Next action", { full: true, hint: "Rule R7 — open records need a next step; closed records stop chasing." })}
        <div className="field full">
          <label htmlFor="field-notes">Notes</label>
          <textarea
            id="field-notes"
            rows={3}
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
        </div>
      </div>

      <fieldset className="source-check" id="source-check">
        <legend>The three-point source-check — mandatory</legend>
        <p className="sc-intro">
          Rule R8. Typing carefully is not the same as being right. Confirm all
          three points, every time, before this record can be saved.
        </p>
        {checkRow("checkedAgainstSource", "1. Checked against source",
          "I compared every field with the original source document.")}
        {checkRow("comparedRelated", "2. Compared related records",
          "I checked for duplicates and compared linked documents and history.")}
        {checkRow("savedCorrectPlace", "3. Saved in the correct place",
          "This record is filed under the right contact, category and confidentiality marking.")}
      </fieldset>

      <div className="btn-row">
        <button type="submit" className="btn" disabled={busy}>
          {busy ? "Saving…" : mode === "create" ? "Save record" : "Save changes"}
        </button>
        <button type="button" className="btn secondary" onClick={() => router.back()}>
          Cancel
        </button>
      </div>
    </form>
  );
}
