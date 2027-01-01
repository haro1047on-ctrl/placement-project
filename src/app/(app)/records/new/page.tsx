import Link from "next/link";
import RecordForm from "@/components/RecordForm";
import SectionHeading from "@/components/SectionHeading";
import { recordFacets, requireSession } from "@/components/server-data";

export default async function NewRecordPage() {
  const session = await requireSession();
  const isAdmin = session.role === "administrator";
  const facets = isAdmin ? await recordFacets(session.role) : { statuses: [], categories: [] };

  return (
    <>
      <SectionHeading
        number="02"
        kicker="Company Records · New entry"
        title="Add a record"
        subtitle="Validated on save; source-check confirmation required."
      />
      {isAdmin ? (
        <RecordForm mode="create" categories={facets.categories} statuses={facets.statuses} />
      ) : (
        <div className="state-box">
          <strong>Administrators only</strong>
          Adding records is an administrator task.{" "}
          <Link href="/records">Back to the register →</Link>
        </div>
      )}
    </>
  );
}
