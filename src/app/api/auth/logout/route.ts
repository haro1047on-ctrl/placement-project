import { NextResponse } from "next/server";
import { logout } from "@/lib/auth";
import { errorResponse } from "../../_helpers";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    await logout();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
