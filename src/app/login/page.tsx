import { redirect } from "next/navigation";
import LoginForm from "@/components/LoginForm";
import { optionalSession } from "@/components/server-data";

export default async function LoginPage() {
  const session = await optionalSession();
  if (session) redirect("/");

  return (
    <main className="login-wrap">
      <p className="masthead-eyebrow">The Checked Register · Data Quality &amp; Records System</p>
      <div className="login-grid">
        <div>
          <h1>
            Reliable records. <em>Ready for analysis.</em>
          </h1>
          <p className="subtitle">
            2,500 records checked against eight validation rules — with every
            problem listed, ranked and fixable.
          </p>
          <p className="sub-note" style={{ marginTop: "1.4rem" }}>
            Sample data is fictional.
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
