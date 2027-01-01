import { redirect } from "next/navigation";
import LoginForm from "@/components/LoginForm";
import { optionalSession } from "@/components/server-data";

export default async function LoginPage() {
  const session = await optionalSession();
  if (session) redirect("/");

  return (
    <main className="login-wrap">
      <p className="masthead-eyebrow">
        University of Sunderland · MSc Applied Data Science with Placement · PROM07
      </p>
      <div className="login-grid">
        <div>
          <h1>
            Reliable records. <em>Ready for analysis.</em>
          </h1>
          <p className="easy-words">
            <span className="easy-label">In easy words</span>
            This is the system Maria Ajmal built from her placement as a Data
            Administrator at Ruman Residential Ltd (September–December 2026). It
            holds 2,500 fictional company records, checks each one against eight
            plain-English rules, and shows exactly which records can be trusted —
            and which still need fixing.
          </p>
          <p className="sub-note" style={{ marginTop: "1.4rem" }}>
            Every record here is honestly labelled fictional sample data. No real
            company data and no personal contact details are included — using dummy
            data is itself evidence of confidentiality.
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
