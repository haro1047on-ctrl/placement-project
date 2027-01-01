import PresentationGuide from "@/components/PresentationGuide";
import SectionHeading from "@/components/SectionHeading";
import { PRESENTATION_STEPS, RECORDING_TIPS } from "@/components/content";
import { requireSession } from "@/components/server-data";

const fmtTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export default async function PresentationPage() {
  await requireSession();
  let clock = 0;

  return (
    <>
      <SectionHeading
        number="08"
        kicker="Presentation"
        title="Ten minutes, nine steps"
        easyWords="The guided route for the recorded video: what to say, what to show on screen, and what each step proves. The timings add up to exactly 10:00, inside the required 5–15 minutes. Remember — no video means not passing the placement."
      />

      <PresentationGuide />

      <h2 className="sub-head">Recording tips</h2>
      <ul style={{ maxWidth: "48rem", color: "var(--ink-soft)" }}>
        {RECORDING_TIPS.map((tip) => (
          <li key={tip} style={{ marginBottom: "0.5rem" }}>{tip}</li>
        ))}
      </ul>

      <h2 className="sub-head">Full video script</h2>
      <p className="sub-note">
        The complete spoken script, step by step, with timings. Print this page
        (the print stylesheet removes the navigation) and keep it beside the
        camera.
      </p>
      <div className="script-text">
        {PRESENTATION_STEPS.map((step, i) => {
          const start = clock;
          clock += step.seconds;
          return (
            <section key={step.title} aria-label={`Step ${i + 1}: ${step.title}`}>
              <p className="script-cue">
                Step {i + 1} · {fmtTime(start)}–{fmtTime(clock)} · {step.title}
              </p>
              <p>
                <em>Show: {step.show.join(" ")}</em>
              </p>
              {step.say.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </section>
          );
        })}
        <p className="script-cue">End · total running time 10:00.</p>
      </div>
    </>
  );
}
