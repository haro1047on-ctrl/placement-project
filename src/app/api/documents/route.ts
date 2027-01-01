import { NextResponse } from "next/server";
import { listDocuments } from "@/lib/store";
import { dirParam, errorResponse, intParam, requireUser } from "../_helpers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireUser();
    const params = new URL(request.url).searchParams;
    const result = await listDocuments({
      q: params.get("q") ?? undefined,
      page: intParam(params, "page", 1),
      pageSize: intParam(params, "pageSize", 25),
      sort: params.get("sort") ?? undefined,
      dir: dirParam(params),
    });
    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}
