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
        "One row per contact record.",
      key: "records" as DatasetKey,
    },
    {
      no: "Dataset 02",
      title: "Documents Register",
      count: atlasCount("totalDocuments", m.totalDocuments),
      detail:
        "One row per filed document, linked to its record.",
      key: "documents" as DatasetKey,
    },
    {
      no: "Dataset 03",
      title: "Quality & Change Log",
      count: atlasCount("totalLogEntries", m.totalLogEntries),
      detail:
        "One row per issue or change, with rule and severity.",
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
        title="Dataset Atlas"
        subtitle="Three linked datasets: catalogue, dictionary, browser and exports."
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

      <h2 className="sub-head">Relationships</h2>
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
          Documents and quality-log entries link to records by{" "}
          <span className="mono">recordId</span>; log entries also carry the{" "}
          <span className="mono">ruleId</span> (R1–R8) that raised them.
        </p>
      </div>

      <h2 className="sub-head">Browse the data</h2>
      <p className="sub-note">
        Searchable, paged, exact counts.
        {session.role === "viewer" && " Contacts are masked for viewers."}
      </p>
      <AtlasBrowser initialDataset={initialDataset} role={session.role} />

      <h2 className="sub-head">Per-field quality profile</h2>
      <p className="sub-note">
        Weakest fields first. {scannedNote}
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
        Every field, with an example.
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

      <p className="sub-note" style={{ marginTop: "1.6rem" }}>
        Clean-only export = records passing R1–R7. Sample data is fictional.
      </p>
    </>
  );
}
