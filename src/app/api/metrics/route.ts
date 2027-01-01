import { NextResponse } from "next/server";
import { getMetrics, getStoreMode } from "@/lib/store";
import { errorResponse, requireUser } from "../_helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireUser();
    const [metrics, mode] = await Promise.all([getMetrics(), getStoreMode()]);
    return NextResponse.json({ ...metrics, storeMode: mode });
  } catch (err) {
    return errorResponse(err);
  }
}
