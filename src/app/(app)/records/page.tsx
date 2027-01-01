import RecordsTable from "@/components/RecordsTable";
import SectionHeading from "@/components/SectionHeading";
import { recordFacets, records, requireSession } from "@/components/server-data";

export default async function RecordsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireSession();
  const sp = await searchParams;
  const one = (key: string) => (typeof sp[key] === "string" ? (sp[key] as string) : "");
  const initialQuery = {
    q: one("q"),
    status: one("status"),
    category: one("category"),
    quality: one("quality"),
    sort: one("sort") || "id",
    dir: (one("dir") === "desc" ? "desc" : "asc") as "asc" | "desc",
    page: Math.max(1, Number(one("page")) || 1),
  };

  const [initial, facets] = await Promise.all([
    records({ ...initialQuery, pageSize: 25 }, session.role),
    recordFacets(session.role),
  ]);

  return (
    <>
      <SectionHeading
        number="02"
        kicker="Company Records"
        title="The Records Register"
        subtitle="Search, filter and sort all 2,500 records."
      />
      <RecordsTable
        initial={initial}
        initialQuery={initialQuery}
        statuses={facets.statuses}
        categories={facets.categories}
        role={session.role}
      />
    </>
  );
}
