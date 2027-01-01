import { exportCsv, type DatasetKey } from "@/lib/store";
import { errorResponse, requireUser } from "../_helpers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const params = new URL(request.url).searchParams;
    const dataset = (params.get("dataset") ?? "records") as DatasetKey;
    const cleanOnly = ["1", "true", "yes"].includes((params.get("clean") ?? "").toLowerCase());
    // Viewer exports are masked server-side (role passed through).
    const csv = await exportCsv(dataset, cleanOnly, user.role);
    const filename = `${dataset}${cleanOnly ? "-clean" : ""}.csv`;
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
