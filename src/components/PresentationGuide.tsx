"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PRESENTATION_STEPS } from "./content";

const fmtTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export default function PresentationGuide() {
  const [step, setStep] = useState(0);
  const total = PRESENTATION_STEPS.reduce((sum, s) => sum + s.seconds, 0);
  const elapsed = PRESENTATION_STEPS.slice(0, step).reduce((sum, s) => sum + s.seconds, 0);
  const current = PRESENTATION_STEPS[step];
  const progress = Math.round(((elapsed + current.seconds) / total) * 100);

  const go = useCallback(
    (next: number) => setStep(Math.max(0, Math.min(PRESENTATION_STEPS.length - 1, next))),
    [],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") go(step + 1);
      if (event.key === "ArrowLeft") go(step - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, go]);

  return (
    <div>
      <div className="present-shell">
        <div className="present-top">
          <span className="present-step-no">
            Step {step + 1} <span className="of">of {PRESENTATION_STEPS.length}</span>
          </span>
          <span className="present-time num">
            {fmtTime(elapsed)} – {fmtTime(elapsed + current.seconds)} of {fmtTime(total)} ·{" "}
            this step {fmtTime(current.seconds)}
          </span>
        </div>
        <div
          className="present-progress"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Presentation progress"
        >
          <span style={{ width: `${progress}%` }} />
        </div>
        <div className="present-body" aria-live="polite">
          <h2>{current.title}</h2>
          <div className="say-show-prove">
            <div className="ssp say">
              <h3>Say this</h3>
              {current.say.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
            <div className="ssp">
              <h3>Show this</h3>
              {current.show.map((line) => (
                <p key={line}>{line}</p>
              ))}
              <p>
                <Link className="btn secondary small" href={current.href}>
                  {current.linkLabel} →
                </Link>
              </p>
            </div>
            <div className="ssp">
              <h3>This proves</h3>
              {current.proves.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </div>
        </div>
        <div className="present-nav">
          <button type="button" className="btn secondary" disabled={step === 0} onClick={() => go(step - 1)}>
            ← Back
          </button>
          <span style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
            Arrow keys work too. Timings add up to exactly {fmtTime(total)}.
          </span>
          <button
            type="button"
            className="btn"
            disabled={step === PRESENTATION_STEPS.length - 1}
            onClick={() => go(step + 1)}
          >
            {step === PRESENTATION_STEPS.length - 1 ? "Final step" : "Next step →"}
          </button>
        </div>
      </div>

      <div className="step-dots" role="group" aria-label="Jump to a step">
        {PRESENTATION_STEPS.map((s, i) => (
          <button
            key={s.title}
            type="button"
            aria-current={i === step ? "step" : undefined}
            aria-label={`Step ${i + 1}: ${s.title} (${fmtTime(s.seconds)})`}
            onClick={() => go(i)}
          >
            {i + 1} · {fmtTime(s.seconds)}
          </button>
        ))}
      </div>
    </div>
  );
}
