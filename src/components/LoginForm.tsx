"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiErrors, fetchJson } from "./format";

export default function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setErrors([]);
    if (!username.trim() || !password) {
      setErrors(["Enter both a username and a password."]);
      return;
    }
    setBusy(true);
    try {
      const { ok, data } = await fetchJson("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      if (!ok) {
        setErrors(apiErrors(data, "Sign-in failed. Check the username and password and try again."));
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setErrors(["Could not reach the sign-in service. Check the app is running and try again."]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="login-card" onSubmit={submit} noValidate>
      <h2>Sign in to the register</h2>
      <p className="sub-note" style={{ marginBottom: "1.2rem" }}>
        Administrators can add and fix records. Viewers can look, but contact
        details stay masked.
      </p>
      {errors.length > 0 && (
        <div className="notice is-error" role="alert">
          <strong>Sign-in problem</strong>
          <ul>
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="field">
        <label htmlFor="username">Username</label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>
      <button type="submit" className="btn" disabled={busy} style={{ width: "100%" }}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
      <div className="demo-hint">
        <strong>Local demo accounts</strong> (only outside production — set real
        passwords in the environment before deploying):
        <br />
        Administrator: <code>admin</code> / <code>admin123</code>
        <br />
        Viewer: <code>viewer</code> / <code>viewer123</code>
      </div>
    </form>
  );
}
