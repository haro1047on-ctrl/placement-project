"use client";

import Link from "next/link";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="state-box is-error" role="alert">
      <strong>This page could not be opened</strong>
      <p>
        Something went wrong while loading this section. Your data has not been
        changed. {error.digest ? `Reference: ${error.digest}.` : ""}
      </p>
      <div className="btn-row" style={{ justifyContent: "center", marginTop: "1rem" }}>
        <button type="button" className="btn secondary small" onClick={reset}>
          Try again
        </button>
        <Link className="btn secondary small" href="/">
          Back to the Overview
        </Link>
      </div>
    </div>
  );
}
