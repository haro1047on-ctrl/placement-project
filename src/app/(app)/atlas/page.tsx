import AtlasBrowser, { type DatasetKey } from "@/components/AtlasBrowser";
import SectionHeading from "@/components/SectionHeading";
import { DATA_DICTIONARY } from "@/components/content";
import {
  atlas,
  documents,
  metrics,
  qualityLog,
  records,
  requireSession,
} from "@/components/server-data";
import {
  DOCUMENT_FIELDS,
  LOG_FIELDS,
  RECORD_FIELDS,
  fmtNum,
} from "@/components/format";

interface FieldProfile {
  dataset: string;
  field: string;
  label: string;
  presentPct: number;
  scanned: number;
}

function profile(
  dataset: string,
  rows: Record<string, unknown>[],
  fields: { key: string; label: string }[],
): FieldProfile[] {
  if (!rows.length) return [];
  return fields.map((f) => {
    const present = rows.filter((r) => {
      const v = r[f.key];
      return v !== null && v !== undefined && v !== "" && v !== false;
    }).length;
    return {
      dataset,
      field: f.key,
      label: f.label,
      presentPct: Math.round((present / rows.length) * 1000) / 10,
      scanned: rows.length,
    };
  });
}

export default async function AtlasPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireSession();
  const sp = await searchParams;
  const requested = typeof sp.dataset === "string" ? sp.dataset : "records";
  const initialDataset: DatasetKey =
    requested === "documents" || requested === "log" ? requested : "records";

  const [{ data: m }, atlasData, recScan, docScan, logScan] = await Promise.all([
    metrics(),
    atlas(),
    records({ page: 1, pageSize: 500, sort: "id", dir: "asc" }, session.role),
    documents({ page: 1, pageSize: 500 }),
    qualityLog({ page: 1, pageSize: 500 }),
  ]);

  const atlasCount = (key: string, fallback: number): number => {
    const v = atlasData?.[key];
    return typeof v === "number" ? v : fallback;
  };

  const catalogue = [
    {
      no: "Dataset 01",
      title: "Company Records",
      count: atlasCount("totalRecords", m.totalRecords),
      detail:
        "One row per contact: who they are, how to reach them, where the record stands, and whether it has been checked against source. This is the register everything else supports.",
      key: "records" as DatasetKey,
    },
    {
      no: "Dataset 02",
      title: "Documents Register",
      count: atlasCount("totalDocuments", m.totalDocuments),
      detail:
        "One row per filed document, linked back to its company record. This is the evidence — the source each record was checked against.",
      key: "documents" as DatasetKey,
    },
    {
      no: "Dataset 03",
      title: "Quality & Change Log",
      count: atlasCount("totalLogEntries", m.totalLogEntries),
      detail:
        "One row per issue found or change made, with the rule that raised it, its severity, and what was done. This is the memory of the checking process.",
      key: "log" as DatasetKey,
    },
  ];

  const profiles: FieldProfile[] = [
    ...profile("Company Records", recScan.rows as unknown as Record<string, unknown>[], RECORD_FIELDS),
    ...profile("Documents Register", docScan.rows as unknown as Record<string, unknown>[], DOCUMENT_FIELDS),
    ...profile("Quality & Change Log", logScan.rows as unknown as Record<string, unknown>[], LOG_FIELDS),
  ];
  const weakest = [...profiles].sort((a, b) => a.presentPct - b.presentPct).slice(0, 12);
  const scannedNote = profiles.length
    ? `Profiled from the first ${fmtNum(Math.max(recScan.rows.length, docScan.rows.length, logScan.rows.length))} rows of each dataset returned by the register.`
    : "Field profiles appear once live data is loaded.";

  return (
    <>
      <SectionHeading
        number="05"
        kicker="Dataset Atlas"
        title="Three datasets, one story"
        easyWords="Records say who. Documents prove it. The quality log remembers every problem found and fixed. This page catalogues all three, explains every field in easy words, and lets you browse and export the full data."
      />

      <div className="dataset-catalogue">
        {catalogue.map((d) => (
          <article className="dataset-cell" key={d.key}>
            <span className="ds-no">{d.no}</span>
            <h3>{d.title}</h3>
            <span className="ds-count">{fmtNum(d.count)}</span>
            <p>{d.detail}</p>
            <div className="btn-row">
              <a className="btn secondary small" href={`/atlas?dataset=${d.key}`}>
                Browse below
              </a>
              <a className="btn secondary small" href={`/api/export?dataset=${d.key}`}>
                Export CSV
              </a>
              {d.key === "records" && (
                <a className="btn secondary small" href="/api/export?dataset=records&clean=1">
                  Clean only
                </a>
              )}
            </div>
          </article>
        ))}
      </div>

      <h2 className="sub-head">Relationships and lineage</h2>
      <p className="sub-note">
        How the three datasets join together, and where each row comes from.
      </p>
      <div className="lineage">
        <div className="flow" aria-label="Data flow">
          <span className="node">Source document arrives</span>
          <span className="arrow" aria-hidden="true">→</span>
          <span className="node">Documents Register</span>
          <span className="arrow" aria-hidden="true">→</span>
          <span className="node">Company Record checked against it</span>
          <span className="arrow" aria-hidden="true">→</span>
          <span className="node">Quality &amp; Change Log</span>
          <span className="arrow" aria-hidden="true">→</span>
          <span className="node">Clean export, ready for analysis</span>
        </div>
        <p>
          <strong>Documents → Records:</strong> each document carries the{" "}
          <span className="mono">recordId</span> it belongs to, and each record
          carries a <span className="mono">documentRef</span> back. A record with no
          linked document has no filed evidence to check against.
        </p>
        <p>
          <strong>Quality Log → Records:</strong> each log entry carries the{" "}
          <span className="mono">recordId</span> and the <span className="mono">ruleId</span>{" "}
          (R1–R8) that raised it, so any record can show its full checking history.
        </p>
        <p>
          <strong>Lineage:</strong> in this demonstration all three datasets are
          deterministic fictional sample data, generated to model the placement
          work — the same dataset on every install, with a deliberate share of
          quality issues so the checks have real work to do. In the workplace, the
          lineage was: source document → data entry → source-check → filed record.
        </p>
      </div>

      <h2 className="sub-head">Browse the data</h2>
      <p className="sub-note">
        Every row of every dataset, searchable and paged with exact counts.
        {session.role === "viewer" && " Contact details are masked for viewers."}
      </p>
      <AtlasBrowser initialDataset={initialDataset} role={session.role} />

      <h2 className="sub-head">Per-field quality profile</h2>
      <p className="sub-note">
        The weakest fields first — where information is most often missing.{" "}
        {scannedNote} A field at 100% is always present; anything lower is a place
        the process leaks.
      </p>
      {weakest.length === 0 ? (
        <div className="state-box">
          <strong>No profile yet</strong>
          Field profiles are calculated from live rows and will appear once the
          register is loaded.
        </div>
      ) : (
        <div className="table-scroll">
          <table className="ledger">
            <thead>
              <tr>
                <th scope="col">Dataset</th>
                <th scope="col">Field</th>
                <th scope="col">Present</th>
                <th scope="col">Rows scanned</th>
              </tr>
            </thead>
            <tbody>
              {weakest.map((p) => (
                <tr key={`${p.dataset}-${p.field}`}>
                  <td>{p.dataset}</td>
                  <td>
                    {p.label} <span className="mono" style={{ color: "var(--muted)" }}>({p.field})</span>
                  </td>
                  <td className="num">
                    <span className={`profile-bar${p.presentPct < 95 ? " is-low" : ""}`} aria-hidden="true">
                      <span style={{ width: `${p.presentPct}%` }} />
                    </span>
                    {p.presentPct}%
                  </td>
                  <td className="num">{fmtNum(p.scanned)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="sub-head">Data dictionary</h2>
      <p className="sub-note">
        Every field, explained in easy words, with an example. If a field cannot be
        explained simply, it should not be in the dataset.
      </p>
      <div className="table-scroll">
        <table className="ledger">
          <thead>
            <tr>
              <th scope="col">Dataset</th>
              <th scope="col">Field</th>
              <th scope="col">What it means</th>
              <th scope="col">Example</th>
            </tr>
          </thead>
          <tbody>
            {DATA_DICTIONARY.map((entry) => (
              <tr key={`${entry.dataset}-${entry.field}`}>
                <td>{entry.dataset}</td>
                <td className="mono">{entry.field}</td>
                <td>{entry.meaning}</td>
                <td>{entry.example}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="method-note" aria-labelledby="atlas-method">
        <h3 id="atlas-method">Methodology note</h3>
        <div>
          <p>
            <strong>Clean definition.</strong> The clean-only export contains records
            passing rules R1–R7 (R8, source-checked, is tracked separately). It is
            the subset
            that is ready for analysis without further cleaning.
          </p>
          <p>
            <strong>Dummy-data honesty.</strong> Names are invented, phone numbers
            use reserved fictional ranges (07700 900xxx / 020 7946 xxxx), emails use
            example domains, and outward postcode districts only, apart from a few deliberately flawed sample values the rules flag. Export
            files carry the same fictional data — they are safe to share as
            assessment evidence.
          </p>
        </div>
      </section>
    </>
  );
}
