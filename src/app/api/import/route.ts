import { NextResponse } from "next/server";
import { importCsv } from "@/lib/store";
import { errorResponse, requireAdmin } from "../_helpers";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await requireAdmin();
    const contentType = request.headers.get("content-type") ?? "";
    let text: string;
    if (contentType.includes("application/json")) {
      const body = (await request.json().catch(() => ({}))) as { csv?: unknown; text?: unknown };
      text = typeof body.csv === "string" ? body.csv : typeof body.text === "string" ? body.text : "";
    } else {
      text = await request.text();
    }
    const report = await importCsv(text, user);
    return NextResponse.json({ ok: true, ...report });
  } catch (err) {
    return errorResponse(err);
  }
}
