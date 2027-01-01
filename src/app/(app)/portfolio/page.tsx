import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { APPENDICES, LEARNING_OUTCOMES, PERSONAL_SKILLS } from "@/components/content";
import { requireSession } from "@/components/server-data";

export default async function PortfolioPage() {
  await requireSession();

  return (
    <>
      <SectionHeading
        number="07"
        kicker="Portfolio of Evidence"
        title="Appendices A–I, honestly labelled"
        easyWords="Everything the PROM07 portfolio needs, in one index: what each appendix is, whether it is direct or indirect evidence, and — honestly — what is ready and what still has to be added before the 8 January 2027 deadline."
      />

      <div className="notice is-error" role="note">
        <strong>Two things still need Maria, not the system:</strong>
        <ul>
          <li>
            <strong>Appendix G — employer/sponsor judgement: To add.</strong> This
            must come from Ruman Residential Ltd and be included in the portfolio.
          </li>
          <li>
            <strong>Appendix I — video presentation: Script ready — record it.</strong>{" "}
            The 10-minute route and full script are in{" "}
            <Link href="/presentation">Presentation</Link>. No video means not
            passing the placement, so record it in good time.
          </li>
        </ul>
      </div>

      <h2 className="sub-head">Appendix index</h2>
      <p className="sub-note">
        Direct evidence shows the work itself. Indirect evidence is other
        people&rsquo;s judgement of the work. The report body should reference each
        appendix where the claim is made.
      </p>
      <div className="appendix-grid">
        {APPENDICES.map((a) => (
          <article className="appendix-cell" key={a.letter}>
            <span className="app-letter">{a.letter}</span>
            <h3>{a.title}</h3>
            <p>{a.detail}</p>
            <div className="btn-row">
              <span className="tag">{a.kind} evidence</span>
              <span className={a.statusClass}>{a.status}</span>
            </div>
            {a.href && (
              <p style={{ marginTop: "0.7rem" }}>
                <Link href={a.href}>Open the evidence →</Link>
              </p>
            )}
          </article>
        ))}
      </div>

      <h2 className="sub-head">Learning outcomes LO1–LO5</h2>
      <p className="sub-note">
        Where each module learning outcome is evidenced. Outcome themes are
        summarised here in plain words — check the exact wording against the
        PROM07 module handbook when writing the report.
      </p>
      <div className="table-scroll">
        <table className="ledger">
          <thead>
            <tr>
              <th scope="col">Outcome</th>
              <th scope="col">Theme</th>
              <th scope="col">Evidence</th>
            </tr>
          </thead>
          <tbody>
            {LEARNING_OUTCOMES.map((lo) => (
              <tr key={lo.id}>
                <td className="mono"><strong>{lo.id}</strong></td>
                <td><strong>{lo.theme}</strong></td>
                <td>
                  {lo.evidence} <Link href={lo.href}>Open →</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="sub-head">Personal skills 1.1–4.3</h2>
      <p className="sub-note">
        Self-development, teamwork, problem solving and communication — each skill
        with the placement evidence that supports it.
      </p>
      {PERSONAL_SKILLS.map((group) => (
        <div key={group.group}>
          <h3 className="sub-head" style={{ fontSize: "1.2rem", marginTop: "1.8rem" }}>
            {group.group}
          </h3>
          <div className="table-scroll">
            <table className="ledger">
              <thead>
                <tr>
                  <th scope="col">Skill</th>
                  <th scope="col">What it is</th>
                  <th scope="col">Evidence</th>
                </tr>
              </thead>
              <tbody>
                {group.items.map((item) => (
                  <tr key={item.id}>
                    <td className="mono"><strong>{item.id}</strong></td>
                    <td><strong>{item.skill}</strong></td>
                    <td>{item.evidence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      <section className="method-note" aria-labelledby="portfolio-note">
        <h3 id="portfolio-note">Submission checklist</h3>
        <div>
          <p>
            <strong>Report:</strong> maximum 25 sides of A4, double-spaced, with a
            single-spaced synopsis of at most 500 words. Sections — Cover Sheet,
            Synopsis, Contents, Introduction, Project(s), Learning Goals and
            Outcomes, Appraisal, Conclusion — each starting on a new page, pages
            numbered except the cover.
          </p>
          <p>
            <strong>Portfolio:</strong> Appendices A–I above, including monthly
            learning logs, reviews, and the employer/sponsor judgement (Appendix G,
            still to add). Reference the portfolio from the report body and
            distinguish direct from indirect evidence.
          </p>
          <p>
            <strong>Video:</strong> 5–15 minutes, recorded from the{" "}
            <Link href="/presentation">guided route</Link>. Deadline for everything:{" "}
            <strong>8 January 2027, 11:59pm</strong>, file upload.
          </p>
        </div>
      </section>
    </>
  );
}
