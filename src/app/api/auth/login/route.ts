import { NextResponse } from "next/server";
import { login } from "@/lib/auth";
import { StoreError } from "@/lib/store";
import { errorResponse } from "../../_helpers";

export const dynamic = "force-dynamic";

// Simple in-memory login throttle: 10 failed attempts per username+IP per
// 10 minutes. Best-effort on serverless (per instance), enough to blunt
// casual password guessing against the demo accounts.
const attempts = new Map<string, { count: number; firstAt: number }>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILURES = 10;

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as
      | { username?: unknown; password?: unknown }
      | null;
    const username = typeof body?.username === "string" ? body.username : "";
    const password = typeof body?.password === "string" ? body.password : "";
    if (!username.trim() || !password) {
      throw new StoreError("BadRequestError", "Enter both a username and a password.", 400);
    }
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    const key = `${username.trim().toLowerCase()}|${ip}`;
    const now = Date.now();
    const entry = attempts.get(key);
    if (entry && now - entry.firstAt < WINDOW_MS && entry.count >= MAX_FAILURES) {
      throw new StoreError(
        "RateLimitError",
        "Too many failed sign-in attempts. Wait a few minutes and try again.",
        429,
      );
    }
    try {
      const user = await login(username, password);
      attempts.delete(key);
      return NextResponse.json({ ok: true, user });
    } catch (err) {
      if (!entry || now - entry.firstAt >= WINDOW_MS) {
        attempts.set(key, { count: 1, firstAt: now });
      } else {
        entry.count += 1;
      }
      throw err;
    }
  } catch (err) {
    return errorResponse(err);
  }
}
