import { NextResponse } from "next/server";
import { listLog } from "@/lib/store";
import { errorResponse, intParam, requireUser } from "../_helpers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireUser();
    const params = new URL(request.url).searchParams;
    const result = await listLog({
      q: params.get("q") ?? undefined,
      status: params.get("status") ?? undefined,
      page: intParam(params, "page", 1),
      pageSize: intParam(params, "pageSize", 25),
      sort: params.get("sort") ?? undefined,
      dir: params.get("dir") === "asc" ? "asc" : params.get("dir") === "desc" ? "desc" : undefined,
    });
    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}
