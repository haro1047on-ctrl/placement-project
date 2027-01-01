/**
 * Demo-account authentication.
 *
 * Accounts come from the environment:
 *   ADMIN_USERNAME / ADMIN_PASSWORD   (role: administrator)
 *   VIEWER_USERNAME / VIEWER_PASSWORD (role: viewer)
 *
 * Outside production only, local defaults admin/admin123 and
 * viewer/viewer123 apply so the app can be shown with zero setup.
 * In production, if a password env var is missing that account cannot
 * sign in at all — demo defaults never work in production.
 *
 * Sessions are an HMAC-SHA256-signed, httpOnly cookie (SESSION_SECRET;
 * a clearly-labelled dev fallback outside production). In production
 * without SESSION_SECRET, login is disabled rather than signing with a
 * known secret.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { Role, SessionUser } from "./types.ts";

const COOKIE_NAME = "dq_session";
const MAX_AGE_SECONDS = 60 * 60 * 12; // 12 hours
const isProduction = () => process.env.NODE_ENV === "production";

interface Account {
  username: string;
  password: string | null; // null = login disabled for this account
  role: Role;
}

function accounts(): Account[] {
  const prod = isProduction();
  return [
    {
      username: process.env.ADMIN_USERNAME || "admin",
      password: process.env.ADMIN_PASSWORD || (prod ? null : "admin123"),
      role: "administrator",
    },
    {
      username: process.env.VIEWER_USERNAME || "viewer",
      password: process.env.VIEWER_PASSWORD || (prod ? null : "viewer123"),
      role: "viewer",
    },
  ];
}

function secret(): string | null {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  return isProduction() ? null : "dev-only-session-secret-do-not-use-in-production";
}

/** Constant-time string compare (lengths are compared via HMAC digests). */
function safeEqual(a: string, b: string): boolean {
  const key = "dq-compare";
  const da = createHmac("sha256", key).update(a).digest();
  const db = createHmac("sha256", key).update(b).digest();
  return timingSafeEqual(da, db);
}

function sign(payload: string, key: string): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

function makeToken(user: SessionUser, key: string): string {
  const payload = Buffer.from(
    JSON.stringify({ u: user.username, r: user.role, exp: Date.now() + MAX_AGE_SECONDS * 1000 }),
    "utf8",
  ).toString("base64url");
  return `${payload}.${sign(payload, key)}`;
}

function verifyToken(token: string | undefined): SessionUser | null {
  const key = secret();
  if (!token || !key) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  if (!safeEqual(signature, sign(payload, key))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      u?: unknown; r?: unknown; exp?: unknown;
    };
    if (typeof data.u !== "string" || (data.r !== "administrator" && data.r !== "viewer")) return null;
    if (typeof data.exp !== "number" || data.exp < Date.now()) return null;
    // The account must still exist (env may have changed since signing).
    if (!accounts().some((a) => a.username === data.u && a.role === data.r && a.password)) return null;
    return { username: data.u, role: data.r };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  return verifyToken(store.get(COOKIE_NAME)?.value);
}

export class AuthError extends Error {
  status = 401;
  code = "AuthError";
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

/**
 * Verify credentials and set the session cookie.
 * Throws AuthError with a named, user-safe message on failure.
 */
export async function login(username: string, password: string): Promise<SessionUser> {
  const key = secret();
  if (!key) {
    throw new AuthError(
      "Sign-in is disabled: SESSION_SECRET is not set in production. Set SESSION_SECRET and the account passwords in the environment, then redeploy.",
    );
  }
  const name = (username ?? "").trim();
  let matched: Account | null = null;
  for (const account of accounts()) {
    // Compare every account so timing does not reveal which username exists.
    const userOk = safeEqual(name, account.username);
    const passOk = account.password !== null && safeEqual(password ?? "", account.password);
    if (userOk && passOk) matched = account;
  }
  if (!matched) {
    const anyEnabled = accounts().some((a) => a.password);
    throw new AuthError(
      anyEnabled
        ? "Sign-in failed: username or password is incorrect."
        : "Sign-in is disabled: account passwords are not set in the environment (demo defaults never work in production).",
    );
  }
  const user: SessionUser = { username: matched.username, role: matched.role };
  const store = await cookies();
  store.set(COOKIE_NAME, makeToken(user, key), {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
  return user;
}

export async function logout(): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
    maxAge: 0,
  });
}
