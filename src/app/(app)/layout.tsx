import Masthead from "@/components/Masthead";
import { requireSession, storeMode } from "@/components/server-data";

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await requireSession();
  const mode = await storeMode();

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <Masthead session={session} modeLabel={mode.label} demo={mode.demo} />
      <main className="page" id="main">
        {children}
      </main>
      <footer className="site-footer">
        <div className="site-footer-inner">
          <p>
            <strong>The Checked Register</strong> — Maria Ajmal, Data Administrator,
            Ruman Residential Ltd, September–December 2026. PROM07 Computing Masters
            Placement, University of Sunderland. Assessment deadline 8 January 2027.
          </p>
          <p>
            <strong>Sample-data honesty note:</strong> every record in this system is
            fictional dummy data (2,500 company records, 4,200 documents, 650 quality
            entries), generated to model the records work described in the placement
            logs. Names are invented, phone numbers use reserved fictional ranges,
            emails use example domains, and locations are outward postcode districts
            only — apart from a few deliberately flawed sample values that the
            rules exist to flag. No real Ruman Residential Ltd data and no personal contact details
            are included — using dummy data is itself evidence of confidentiality.
          </p>
        </div>
      </footer>
    </>
  );
}
