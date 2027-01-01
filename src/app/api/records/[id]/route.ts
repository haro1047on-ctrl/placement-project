import { NextResponse } from "next/server";
import { getRecord, updateRecord } from "@/lib/store";
import type { CompanyRecord, SourceCheck } from "@/lib/types";
import { errorResponse, requireAdmin, requireUser } from "../../_helpers";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const record = await getRecord(decodeURIComponent(id), user.role);
    return NextResponse.json(record);
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAdmin();
    const { id } = await params;
    const body = (await request.json().catch(() => ({}))) as {
      record?: Partial<CompanyRecord>;
      sourceCheck?: SourceCheck;
    } & Partial<CompanyRecord>;
    const record = await updateRecord(
      decodeURIComponent(id),
      body.record ?? body,
      body.sourceCheck as SourceCheck,
      user,
    );
    return NextResponse.json({ ok: true, record });
  } catch (err) {
    return errorResponse(err);
  }
}
