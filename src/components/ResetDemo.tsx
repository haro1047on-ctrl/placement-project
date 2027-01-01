"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiErrors, fetchJson } from "./format";

export default function ResetDemo() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function reset() {
    setBusy(true);
    setMessage(null);
    try {
      const { ok, data } = await fetchJson("/api/reset", { method: "POST" });
      if (!ok) {
        setMessage({ ok: false, text: apiErrors(data, "The demo data could not be reset.")[0] });
        return;
      }
      setMessage({
        ok: true,
        text: "Demo data reset. The register is back to the original 2,500 / 4,200 / 650 fictional dataset, ready to record.",
      });
      setConfirming(false);
      router.refresh();
    } catch {
      setMessage({ ok: false, text: "Could not reach the server. The data was not reset." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {message && (
        <div className={`notice${message.ok ? "" : " is-error"}`} role={message.ok ? "status" : "alert"}>
          <p>{message.text}</p>
        </div>
      )}
      {!confirming ? (
        <button type="button" className="btn danger" onClick={() => setConfirming(true)}>
          Reset demo data
        </button>
      ) : (
        <div className="notice is-error" role="alertdialog" aria-label="Confirm reset">
          <p>
            <strong>Are you sure?</strong> This discards every change made in this
            demo — added records, fixes, imports — and restores the original
            fictional dataset. It cannot be undone.
          </p>
          <div className="btn-row" style={{ marginTop: "0.8rem" }}>
            <button type="button" className="btn danger" disabled={busy} onClick={() => void reset()}>
              {busy ? "Resetting…" : "Yes, reset everything"}
            </button>
            <button type="button" className="btn secondary" disabled={busy} onClick={() => setConfirming(false)}>
              Keep my changes
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
