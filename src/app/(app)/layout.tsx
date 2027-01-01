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
          <p><strong>The Checked Register</strong> — Data Quality &amp; Records System. Sample data is fictional.</p>
        </div>
      </footer>
    </>
  );
}
