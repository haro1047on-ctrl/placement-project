/** Static reference content: validation rules and data dictionary. */

export interface RuleDef {
  id: string;
  title: string;
  description: string;
  why: string;
  /** /records query that shows the records this rule flags. */
  filterHref: string;
  filterLabel: string;
}

export const RULES: RuleDef[] = [
  {
    id: "R1",
    title: "Required fields present",
    description: "Name, category, email, phone, area, postcode district, status, dates, owner and next action must all be filled in.",
    why: "A record missing any of these cannot be worked or followed up. Missing entries were the most common defect found when checking records against source.",
    filterHref: "/records?quality=missing-contact",
    filterLabel: "See records missing contact details",
  },
  {
    id: "R2",
    title: "Email address format",
    description: "The email must be shaped like a real address — name, @, and a proper domain.",
    why: "Malformed emails bounce and break follow-up. Checking the format at entry catches the error while the source document is still to hand.",
    filterHref: "/records?quality=attention",
    filterLabel: "See records needing attention",
  },
  {
    id: "R3",
    title: "Phone number format",
    description: "The phone number must be a dialable UK number in a consistent format.",
    why: "Consistent formatting keeps numbers dialable and makes duplicate detection by phone reliable.",
    filterHref: "/records?quality=attention",
    filterLabel: "See records needing attention",
  },
  {
    id: "R4",
    title: "Postcode district format",
    description: "Only the outward postcode district is stored — SR1, NE4 — never a full postcode or address.",
    why: "The district is enough to sort and filter by area without holding a full address. A full postcode is flagged for correction and confidentiality.",
    filterHref: "/records?quality=attention",
    filterLabel: "See records needing attention",
  },
  {
    id: "R5",
    title: "Date logic",
    description: "Dates must be real, inside the record window, and a record cannot be updated before it was received.",
    why: "Impossible dates usually mean a typing error — and they corrupt month-by-month reporting.",
    filterHref: "/records?quality=attention",
    filterLabel: "See records needing attention",
  },
  {
    id: "R6",
    title: "Duplicate detection",
    description: "The same contact entered twice — same email or phone, or a near-identical name in the same area — is flagged.",
    why: "Duplicates split the history and cause double work. Possible duplicates are flagged for a human decision, never auto-deleted.",
    filterHref: "/records?quality=duplicates",
    filterLabel: "See possible duplicates",
  },
  {
    id: "R7",
    title: "Status / next-action consistency",
    description: "Status and next action must agree: closed records stop chasing, open records always have a next step.",
    why: "Inconsistency is how records get lost — nobody acts because the record says two different things.",
    filterHref: "/records?quality=attention",
    filterLabel: "See records needing attention",
  },
  {
    id: "R8",
    title: "Source-checked (process control)",
    description: "Every record should be checked against its source document before it is relied on, confirmed by the three-point source-check.",
    why: "This is a process control rather than a data defect, so it is tracked separately from the quality score — but it is the habit that makes the other seven rules trustworthy.",
    filterHref: "/records?quality=attention",
    filterLabel: "See records needing attention",
  },
];

export interface DictionaryEntry {
  dataset: string;
  field: string;
  meaning: string;
  example: string;
}

export const DATA_DICTIONARY: DictionaryEntry[] = [
  { dataset: "Company Records", field: "id", meaning: "Unique reference for the record. Never reused.", example: "RR-0001" },
  { dataset: "Company Records", field: "contactName", meaning: "Name of the contact person (fictional in this sample).", example: "Amelia Hart" },
  { dataset: "Company Records", field: "category", meaning: "What kind of contact this is, used for filtering and reporting.", example: "Landlord" },
  { dataset: "Company Records", field: "email / phone", meaning: "How the office reaches the contact. Masked for viewers.", example: "a•••@example.co.uk" },
  { dataset: "Company Records", field: "area / postcodeDistrict", meaning: "General location only — outward postcode district, never a full address.", example: "SR1" },
  { dataset: "Company Records", field: "status / priority / nextAction", meaning: "Where the record stands, how urgent it is, and what happens next.", example: "In progress · High" },
  { dataset: "Company Records", field: "sourceChannel", meaning: "How the record arrived at the office.", example: "Email" },
  { dataset: "Company Records", field: "dateReceived / lastUpdated", meaning: "When the record arrived and when it last changed.", example: "2026-10-14" },
  { dataset: "Company Records", field: "documentRef", meaning: "Link to the filed source document in the Documents Register.", example: "DOC-00011" },
  { dataset: "Company Records", field: "sourceChecked / sourceCheckedDate", meaning: "Whether the record was compared with its source, and when. Rule R8.", example: "Yes · 2026-10-15" },
  { dataset: "Company Records", field: "confidentiality", meaning: "How carefully the record must be handled.", example: "Internal" },
  { dataset: "Documents Register", field: "recordId", meaning: "The company record this document belongs to.", example: "RR-0001" },
  { dataset: "Documents Register", field: "documentType / format / sizeKb", meaning: "What the document is, its file format and size.", example: "Tenancy agreement · PDF" },
  { dataset: "Documents Register", field: "dateReceived / dateFiled / filedBy", meaning: "When it arrived, when it was filed, and by whom.", example: "2026-10-14" },
  { dataset: "Documents Register", field: "storagePath / version", meaning: "Where the file lives and which version is current.", example: "v2" },
  { dataset: "Documents Register", field: "verificationStatus", meaning: "Whether the document itself has been verified.", example: "Verified" },
  { dataset: "Quality & Change Log", field: "recordId / ruleId", meaning: "Which record the entry is about and which rule (R1–R8) raised it.", example: "RR-0001 · R1" },
  { dataset: "Quality & Change Log", field: "entryType / fieldAffected", meaning: "What kind of issue or change, and which field it touched.", example: "Missing value · email" },
  { dataset: "Quality & Change Log", field: "severity", meaning: "How serious the issue is: high, medium or low. The queue works worst-first.", example: "High" },
  { dataset: "Quality & Change Log", field: "detectedDate / detectedBy", meaning: "When the issue was found and who or what found it.", example: "2026-11-02" },
  { dataset: "Quality & Change Log", field: "status / resolvedDate / actionTaken", meaning: "Whether it is open or resolved, when, and what was done.", example: "Resolved" },
];
