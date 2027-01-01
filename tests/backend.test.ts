import assert from "node:assert/strict";
import { test } from "node:test";
import { generateDataset } from "../src/lib/seed-data.ts";
import {
  createRecord,
  exportCsv,
  getAtlas,
  getMetrics,
  getRecord,
  getRules,
  importCsv,
  listDocuments,
  listLog,
  listRecords,
  maskEmail,
  maskPhone,
  parseCsv,
  resetDemo,
} from "../src/lib/store.ts";
import { validateRecord } from "../src/lib/validation.ts";
import type { CompanyRecord, SessionUser } from "../src/lib/types.ts";

const admin: SessionUser = { username: "admin", role: "administrator" };
const fullCheck = { checkedAgainstSource: true, comparedRelated: true, savedCorrectPlace: true };
const noCheck = { checkedAgainstSource: false, comparedRelated: true, savedCorrectPlace: true };

test("seed counts are 2500 / 4200 / 650 and generation is deterministic", () => {
  const a = generateDataset();
  const b = generateDataset();
  assert.equal(a.records.length, 2500);
  assert.equal(a.documents.length, 4200);
  assert.equal(a.log.length, 650);
  assert.deepEqual(a.records[0], b.records[0]);
  assert.deepEqual(a.records[2499], b.records[2499]);
  assert.equal(new Set(a.records.map((r) => r.id)).size, 2500);
  assert.equal(new Set(a.documents.map((d) => d.id)).size, 4200);
  assert.equal(new Set(a.log.map((e) => e.id)).size, 650);
});

test("seed links resolve: documents and log entries point at real records", () => {
  const { records, documents, log } = generateDataset();
  const ids = new Set(records.map((r) => r.id));
  assert.ok(documents.every((d) => ids.has(d.recordId)), "every document links to a record");
  assert.ok(log.every((e) => ids.has(e.recordId)), "every log entry links to a record");
  const docIds = new Set(documents.map((d) => d.id));
  const withRef = records.filter((r) => r.documentRef.trim());
  assert.ok(withRef.length > 0);
  assert.ok(withRef.every((r) => docIds.has(r.documentRef)), "documentRef resolves");
});

test("seed contact data is fictional (example domains, reserved phone ranges)", () => {
  const { records } = generateDataset();
  const emails = records.map((r) => r.email.trim()).filter(Boolean);
  const exampleEmails = emails.filter((e) => /example\./i.test(e));
  assert.ok(exampleEmails.length / emails.length > 0.9,
    `most emails use example domains (${exampleEmails.length}/${emails.length})`);
  assert.ok(!emails.some((e) => /@(gmail|hotmail|yahoo|outlook|icloud)\./i.test(e)),
    "no real consumer email domains");
  const phones = records.map((r) => r.phone.replace(/\D/g, "")).filter((p) => p.length >= 10);
  const fictional = phones.filter((p) => p.startsWith("07700900") || p.startsWith("0207946"));
  assert.ok(fictional.length / phones.length > 0.9,
    `most phones use reserved fictional ranges (${fictional.length}/${phones.length})`);
  // Outward postcode districts only; the few full postcodes present are
  // deliberate R4 defects for the quality tooling to flag.
  const fullPostcodes = records.filter((r) =>
    /^[A-Z]{1,2}\d[A-Z\d]?\s+\d[A-Z]{2}$/i.test(r.postcodeDistrict.trim()));
  assert.ok(fullPostcodes.length / records.length < 0.02,
    `full postcodes are rare deliberate defects (${fullPostcodes.length})`);
});

test("metrics agree with the dataset", async () => {
  const m = await getMetrics();
  assert.equal(m.totalRecords, 2500);
  assert.equal(m.totalDocuments, 4200);
  assert.equal(m.totalLogEntries, 650);
  assert.equal(m.cleanRecords + m.needingAttention, 2500);
  assert.ok(m.completeness > 0 && m.completeness <= 100);
  assert.ok(m.qualityScore >= 0 && m.qualityScore <= 100);
  assert.ok(m.openIssues > 0, "seed contains open quality issues to work");
  assert.equal(m.statusBreakdown.reduce((s, x) => s + x.count, 0), 2500);
});

test("rules register reports pass/fail per rule R1-R8", async () => {
  const rules = await getRules();
  assert.equal(rules.length, 8);
  for (const rule of rules) {
    assert.equal(rule.pass + rule.fail, 2500, `${rule.id} pass+fail`);
    assert.ok(rule.why.length > 0 && rule.month.length > 0);
  }
});

test("atlas catalogue, dictionary and field profiles cover all datasets", async () => {
  const atlas = await getAtlas();
  assert.equal(atlas.totalRecords, 2500);
  assert.equal(atlas.totalDocuments, 4200);
  assert.equal(atlas.totalLogEntries, 650);
  assert.equal(atlas.catalogue.length, 3);
  assert.equal(atlas.dictionary.length, 19 + 13 + 11);
  assert.ok(atlas.dictionary.every((d) => d.definition && d.type && d.rule));
  assert.equal(atlas.fieldProfiles.length, 19 + 13 + 11);
  assert.ok(atlas.fieldProfiles.every((p) => p.completeness >= 0 && p.completeness <= 100));
  assert.ok(atlas.relationships.length >= 3);
});

test("viewer masking is enforced server-side", async () => {
  const asViewer = await listRecords({ page: 1, pageSize: 50 }, "viewer");
  for (const row of asViewer.rows) {
    if (row.email) assert.ok(row.email.includes("•"), `masked email: ${row.email}`);
    if (row.phone) assert.ok(row.phone.includes("•"), `masked phone: ${row.phone}`);
  }
  const asAdmin = await listRecords({ page: 1, pageSize: 50 }, "administrator");
  assert.ok(asAdmin.rows.some((r) => r.email.includes("@") && !r.email.includes("•")));
  assert.equal(maskEmail("maria@example.com"), "m•••@example.com");
  assert.ok(maskPhone("07700 900123").endsWith("123"));
  const detail = await getRecord(asAdmin.rows[0].id, "viewer");
  if (detail.email) assert.ok(detail.email.includes("•"));
});

test("paging, search and saved views return exact totals", async () => {
  const page = await listRecords({ page: 2, pageSize: 25 }, "administrator");
  assert.equal(page.total, 2500);
  assert.equal(page.rows.length, 25);
  assert.equal(page.pages, 100);
  const docs = await listDocuments({ page: 1, pageSize: 10 });
  assert.equal(docs.total, 4200);
  const log = await listLog({ page: 1, pageSize: 10 });
  assert.equal(log.total, 650);
  const open = await listLog({ status: "open", page: 1, pageSize: 5 });
  assert.ok(open.rows.every((e) => e.status === "Open" || e.status === "In progress"));
  const clean = await listRecords({ quality: "clean", page: 1, pageSize: 5 }, "administrator");
  const m = await getMetrics();
  assert.equal(clean.total, m.cleanRecords);
});

test("CSV exports have exact row counts; clean-only matches metrics", async () => {
  const records = parseCsv(await exportCsv("records", false, "administrator"));
  assert.equal(records.length - 1, 2500);
  assert.ok(records[0].includes("contactName") && records[0].includes("email"));
  const documents = parseCsv(await exportCsv("documents", false, "administrator"));
  assert.equal(documents.length - 1, 4200);
  const log = parseCsv(await exportCsv("log", false, "administrator"));
  assert.equal(log.length - 1, 650);
  const m = await getMetrics();
  const clean = parseCsv(await exportCsv("records", true, "administrator"));
  assert.equal(clean.length - 1, m.cleanRecords);
  const viewerCsv = await exportCsv("records", false, "viewer");
  assert.ok(viewerCsv.includes("•••@"), "viewer export is masked");
});

function uniqueValidRecord(): CompanyRecord {
  const { records } = generateDataset();
  const usedPhones = new Set(records.map((r) => r.phone.replace(/\D/g, "")));
  let phone = "";
  for (let i = 0; i < 1000 && !phone; i++) {
    const candidate = `07700 900${String(i).padStart(3, "0")}`;
    if (!usedPhones.has(candidate.replace(/\D/g, ""))) phone = candidate;
  }
  assert.ok(phone, "found an unused fictional phone number");
  const base = records.find((r) => r.area && r.postcodeDistrict) ?? records[0];
  return {
    id: "", category: base.category || "Enquiry", contactName: "Zztest Unique Person",
    email: "zztest.unique@example.com", phone, area: base.area,
    postcodeDistrict: base.postcodeDistrict || "SR1", status: "New",
    priority: "Medium", sourceChannel: "Email", dateReceived: "2026-12-01",
    lastUpdated: "2026-12-01", assignedTo: "Maria Ajmal", documentRef: "",
    sourceChecked: false, sourceCheckedDate: "", confidentiality: "Internal",
    nextAction: "Review and reply", notes: "Backend test record.",
  };
}

test("validation blocks missing email, invalid email, duplicates, missing source-check", async () => {
  const valid = uniqueValidRecord();
  assert.deepEqual(
    validateRecord({ ...valid, sourceChecked: true }).filter((i) => i.ruleId !== "R6"), []);

  await assert.rejects(
    createRecord({ ...valid, email: "" }, fullCheck, admin),
    (err: Error & { code?: string }) => err.code === "ValidationError" && /R1/.test(err.message),
  );
  await assert.rejects(
    createRecord({ ...valid, email: "not-an-email" }, fullCheck, admin),
    (err: Error & { code?: string }) => err.code === "ValidationError" && /R2/.test(err.message),
  );
  const { records } = generateDataset();
  const existing = records.find((r) => r.email.includes("@example"));
  assert.ok(existing);
  await assert.rejects(
    createRecord({ ...valid, email: existing.email }, fullCheck, admin),
    (err: Error & { code?: string }) => err.code === "ValidationError" && /R6/.test(err.message),
  );
  await assert.rejects(
    createRecord(valid, noCheck, admin),
    (err: Error & { code?: string }) => err.code === "SourceCheckError",
  );
});

test("create + import + reset round-trip", async () => {
  const created = await createRecord(uniqueValidRecord(), fullCheck, admin);
  assert.ok(created.id);
  assert.equal(created.sourceChecked, true);
  const detail = await getRecord(created.id, "administrator");
  assert.ok(detail.log.length >= 1, "change entry written to quality log");

  const header = "contactName,category,email,phone,area,postcodeDistrict,status,dateReceived,lastUpdated,assignedTo,nextAction,sourceChecked";
  const good = uniqueValidRecord();
  const used = new Set(generateDataset().records.map((r) => r.phone.replace(/\D/g, "")));
  used.add(created.phone.replace(/\D/g, ""));
  let importPhone = "";
  for (let i = 0; i < 1000 && !importPhone; i++) {
    const candidate = `020 7946 0${String(i).padStart(3, "0")}`;
    if (!used.has(candidate.replace(/\D/g, ""))) importPhone = candidate;
  }
  assert.ok(importPhone);
  const csv = [
    header,
    `"Import, Test Person",${good.category},import.test@example.com,${importPhone},${good.area},${good.postcodeDistrict},New,2026-12-02,2026-12-02,Maria Ajmal,Review and reply,true`,
    `Broken Row,${good.category},,${importPhone},${good.area},${good.postcodeDistrict},New,2026-12-02,2026-12-02,Maria Ajmal,Review and reply,true`,
  ].join("\n");
  const report = await importCsv(csv, admin);
  assert.equal(report.imported, 1, `valid quoted-field row imported: ${JSON.stringify(report)}`);
  assert.equal(report.rejected, 1, "row with missing email rejected");
  assert.ok(report.errors[0].message.includes("R1"));

  const counts = await resetDemo(admin);
  assert.deepEqual(
    { records: counts.records, documents: counts.documents, log: counts.log },
    { records: 2500, documents: 4200, log: 650 },
  );
  const m = await getMetrics();
  assert.equal(m.totalRecords, 2500);
});
