import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { StoreError } from "@/lib/store";
import type { SessionUser } from "@/lib/types";

/** Shared route-handler guards: 401 unauthenticated, 403 viewer mutation,
 *  JSON errors with a named `code` plus human-readable `errors`. */

export function errorResponse(err: unknown): NextResponse {
  if (err instanceof StoreError) {
    return NextResponse.json(
      {
        error: err.message,
        code: err.code,
        errors: err.issues?.length
          ? err.issues.map((i) => `${i.ruleId}: ${i.message}`)
          : [err.message],
        issues: err.issues ?? [],
      },
      { status: err.status },
    );
  }
  const e = err as { name?: string; message?: string; status?: number; code?: string };
  const status = typeof e?.status === "number" ? e.status : 500;
  const message =
    status === 500
      ? "Something went wrong on the server. Nothing was saved — please try again."
      : e?.message || "Request failed.";
  if (status === 500) console.error("[api]", err);
  return NextResponse.json(
    { error: message, code: e?.code || e?.name || "ServerError", errors: [message] },
    { status },
  );
}

export async function requireUser(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) {
    throw new StoreError("UnauthenticatedError", "You must sign in to use this service.", 401);
  }
  return session;
}

export async function requireAdmin(): Promise<SessionUser> {
  const session = await requireUser();
  if (session.role !== "administrator") {
    throw new StoreError(
      "ForbiddenError",
      "Viewers are read-only: this action needs an Administrator account.",
      403,
    );
  }
  return session;
}

export const intParam = (params: URLSearchParams, key: string, fallback: number): number => {
  const n = Number(params.get(key));
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
};

export const dirParam = (params: URLSearchParams): "asc" | "desc" =>
  params.get("dir") === "desc" ? "desc" : "asc";
