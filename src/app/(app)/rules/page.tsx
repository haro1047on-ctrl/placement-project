import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";
import { RULES } from "@/components/content";
import { metrics, rules, requireSession } from "@/components/server-data";
import { fmtNum } from "@/components/format";

export default async function RulesPage() {
  await requireSession();
  const [liveRules, { data: m }] = await Promise.all([rules(), metrics()]);
  const byId = new Map(liveRules.map((r) => [r.id.toUpperCase(), r]));

  return (
    <>
      <SectionHeading
        number="04"
        kicker="Rules Register"
        title="Eight rules, in plain English"
        easyWords="These are the checks every record must pass. Each rule says what it checks, why it matters, the placement month it came from, and how many records pass or fail right now. Click a rule to see the records it flags."
      />

      <div className="rules-register">
        {RULES.map((rule) => {
          const live = byId.get(rule.id);
          const fail = live?.fail;
          const pass =
            live?.pass ??
            (fail !== undefined && m.totalRecords ? m.totalRecords - fail : undefined);
          return (
            <Link key={rule.id} className="rule-row" href={rule.filterHref}>
              <span className="rule-id">{rule.id}</span>
              <span className="rule-body">
                <h3>{live?.title ?? rule.title}</h3>
                <p>{live?.description ?? rule.description}</p>
                <p className="rule-why">
                  <strong>Why it matters:</strong> {live?.why ?? rule.why}
                </p>
              </span>
              <span className="rule-counts">
                {pass !== undefined ? (
                  <>
                    <span className="pass">{fmtNum(pass)} pass</span>
                    <span className="fail">
                      {fail !== undefined ? `${fmtNum(fail)} fail` : "fail count pending"}
                    </span>
                  </>
                ) : (
                  <span className="fail" style={{ color: "var(--muted)" }}>
                    Live counts load with the register
                  </span>
                )}
                <span className="rule-month">Learned · {live?.month ?? rule.month}</span>
                <span className="rule-go">{rule.filterLabel} →</span>
              </span>
            </Link>
          );
        })}
      </div>

      <section className="method-note" aria-labelledby="rules-method">
        <h3 id="rules-method">How to read this register</h3>
        <div>
          <p>
            A record is <strong>clean</strong> when it passes rules R1–R7; rule
            R8 (source-checked) is a process control tracked separately. Failing
            one of R1–R7 is enough to
            join the <Link href="/quality">Quality Queue</Link> — that strictness is
            deliberate, because one missing email is enough to lose a reply.
          </p>
          <p>
            The pass and fail counts are live. Fix a record, come back here, and the
            numbers have moved. That is the difference between hoping data is good
            and knowing.
          </p>
        </div>
      </section>
    </>
  );
}
