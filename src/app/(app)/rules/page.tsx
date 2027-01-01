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
        subtitle="The eight checks every record must pass, with live pass/fail counts."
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
                <span className="rule-go">{rule.filterLabel} →</span>
              </span>
            </Link>
          );
        })}
      </div>

      <p className="sub-note" style={{ marginTop: "1.6rem" }}>
        Clean = passes R1–R7. R8 is a process control, tracked separately.
      </p>
    </>
  );
}
