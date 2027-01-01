import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { JOURNEY, LEARNINGS } from "@/components/content";
import { requireSession } from "@/components/server-data";

export default async function JourneyPage() {
  await requireSession();

  return (
    <>
      <SectionHeading
        number="06"
        kicker="Journey & Evidence"
        title="Four months, four lessons"
        easyWords="September to December 2026 at Ruman Residential Ltd, month by month: the problem Maria faced, what she did, what changed, and what she would improve next. Every lesson is then mapped to the part of this system that proves it."
      />

      <div className="month-ledger">
        {JOURNEY.map((m, i) => (
          <article className="month-row" key={m.month}>
            <h2 className="month-name">
              {m.month.replace(" 2026", "")}
              <small>
                Month {i + 1} · {m.theme}
              </small>
            </h2>
            <div className="month-cell">
              <h4>The problem</h4>
              <p>{m.problem}</p>
            </div>
            <div className="month-cell">
              <h4>What I did</h4>
              <p>{m.action}</p>
            </div>
            <div className="month-cell">
              <h4>The result</h4>
              <p>{m.result}</p>
            </div>
            <div className="month-cell">
              <h4>Next improvement</h4>
              <p>{m.next}</p>
            </div>
          </article>
        ))}
      </div>

      <h2 className="sub-head">Evidence matrix — nine learnings</h2>
      <p className="sub-note">
        Each learning from the monthly logs, the month it was learned, and the
        working feature in this system that evidences it. Follow any link to see
        the evidence live.
      </p>
      <div className="table-scroll">
        <table className="ledger">
          <thead>
            <tr>
              <th scope="col">No.</th>
              <th scope="col">Learning</th>
              <th scope="col">Month</th>
              <th scope="col">Evidence in this system</th>
            </tr>
          </thead>
          <tbody>
            {LEARNINGS.map((l) => (
              <tr key={l.no}>
                <td className="num" style={{ fontFamily: "var(--serif)", fontSize: "1.2rem", color: "var(--teal)" }}>
                  {l.no}
                </td>
                <td><strong>{l.learning}</strong></td>
                <td>{l.month} 2026</td>
                <td>
                  <Link href={l.href}>{l.feature} →</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="method-note" aria-labelledby="journey-note">
        <h3 id="journey-note">A note on honesty</h3>
        <div>
          <p>
            This journey is drawn from Maria&rsquo;s four monthly placement logs
            (September–December 2026). The system demonstrates the work those logs
            describe using fictional sample data — it does not contain, and must not
            be mistaken for, real Ruman Residential Ltd records.
          </p>
          <p>
            Where the logs describe a habit, the system turns it into a mechanism:
            checking against source became a mandatory three-point confirmation;
            spotting missing entries became rules R1–R8 with live counts. That is
            the difference between describing good practice and building it in.
          </p>
        </div>
      </section>
    </>
  );
}
