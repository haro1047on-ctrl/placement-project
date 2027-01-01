import Link from "next/link";

export default function NotFound() {
  return (
    <main className="login-wrap">
      <p className="masthead-eyebrow">The Checked Register</p>
      <div className="state-box" style={{ marginTop: "2rem" }}>
        <strong>That page is not in the register</strong>
        The page or record you asked for does not exist.
        <div className="btn-row" style={{ justifyContent: "center", marginTop: "1.2rem" }}>
          <Link className="btn small" href="/">Overview</Link>
          <Link className="btn secondary small" href="/records">Records register</Link>
        </div>
      </div>
    </main>
  );
}
