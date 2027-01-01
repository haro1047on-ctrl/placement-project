import { NextResponse } from "next/server";
import { resetDemo } from "@/lib/store";
import { errorResponse, requireAdmin } from "../_helpers";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const user = await requireAdmin();
    const counts = await resetDemo(user);
    return NextResponse.json({ ok: true, ...counts });
  } catch (err) {
    return errorResponse(err);
  }
}
