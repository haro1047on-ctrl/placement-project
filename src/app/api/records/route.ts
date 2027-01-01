import { NextResponse } from "next/server";
import { createRecord, listRecords } from "@/lib/store";
import type { CompanyRecord, SourceCheck } from "@/lib/types";
import { dirParam, errorResponse, intParam, requireAdmin, requireUser } from "../_helpers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const params = new URL(request.url).searchParams;
    const result = await listRecords(
      {
        q: params.get("q") ?? undefined,
        status: params.get("status") ?? undefined,
        category: params.get("category") ?? undefined,
        quality: params.get("quality") ?? undefined,
        sort: params.get("sort") ?? undefined,
        dir: dirParam(params),
        page: intParam(params, "page", 1),
        pageSize: intParam(params, "pageSize", 25),
      },
      user.role,
    );
    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAdmin();
    const body = (await request.json().catch(() => ({}))) as {
      record?: Partial<CompanyRecord>;
      sourceCheck?: SourceCheck;
    } & Partial<CompanyRecord>;
    const record = await createRecord(body.record ?? body, body.sourceCheck as SourceCheck, user);
    return NextResponse.json({ ok: true, record }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
