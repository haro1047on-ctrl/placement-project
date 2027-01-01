/** Static editorial content for The Checked Register.
 *  Grounded in Maria Ajmal's placement logs as summarised in the project
 *  README: accurate data entry, organised digital records, sorting and
 *  filtering, spotting missing or inconsistent entries, validation and
 *  quality checking, checking against source, and confidentiality.
 *  No invented technical skills are claimed anywhere in this file. */

export interface RuleDef {
  id: string;
  title: string;
  description: string;
  why: string;
  month: string;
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
    month: "September 2026",
    filterHref: "/records?quality=missing-contact",
    filterLabel: "See records missing contact details",
  },
  {
    id: "R2",
    title: "Email address format",
    description: "The email must be shaped like a real address — name, @, and a proper domain.",
    why: "Malformed emails bounce and break follow-up. Checking the format at entry catches the error while the source document is still to hand.",
    month: "September 2026",
    filterHref: "/records?quality=attention",
    filterLabel: "See records needing attention",
  },
  {
    id: "R3",
    title: "Phone number format",
    description: "The phone number must be a dialable UK number in a consistent format.",
    why: "Consistent formatting keeps numbers dialable and makes duplicate detection by phone reliable.",
    month: "October 2026",
    filterHref: "/records?quality=attention",
    filterLabel: "See records needing attention",
  },
  {
    id: "R4",
    title: "Postcode district format",
    description: "Only the outward postcode district is stored — SR1, NE4 — never a full postcode or address.",
    why: "The district is enough to sort and filter by area without holding a full address. A full postcode is flagged for correction and confidentiality.",
    month: "October 2026",
    filterHref: "/records?quality=attention",
    filterLabel: "See records needing attention",
  },
  {
    id: "R5",
    title: "Date logic",
    description: "Dates must be real, inside the record window, and a record cannot be updated before it was received.",
    why: "Impossible dates usually mean a typing error — and they corrupt month-by-month reporting.",
    month: "October 2026",
    filterHref: "/records?quality=attention",
    filterLabel: "See records needing attention",
  },
  {
    id: "R6",
    title: "Duplicate detection",
    description: "The same contact entered twice — same email or phone, or a near-identical name in the same area — is flagged.",
    why: "Duplicates split the history and cause double work. Possible duplicates are flagged for a human decision, never auto-deleted.",
    month: "November 2026",
    filterHref: "/records?quality=duplicates",
    filterLabel: "See possible duplicates",
  },
  {
    id: "R7",
    title: "Status / next-action consistency",
    description: "Status and next action must agree: closed records stop chasing, open records always have a next step.",
    why: "Inconsistency is how records get lost — nobody acts because the record says two different things.",
    month: "November 2026",
    filterHref: "/records?quality=attention",
    filterLabel: "See records needing attention",
  },
  {
    id: "R8",
    title: "Source-checked (process control)",
    description: "Every record should be checked against its source document before it is relied on, confirmed by the three-point source-check.",
    why: "This is a process control rather than a data defect, so it is tracked separately from the quality score — but it is the habit that makes the other seven rules trustworthy.",
    month: "December 2026",
    filterHref: "/records?quality=attention",
    filterLabel: "See records needing attention",
  },
];

export interface MonthEntry {
  month: string;
  theme: string;
  problem: string;
  action: string;
  result: string;
  next: string;
}

export const JOURNEY: MonthEntry[] = [
  {
    month: "September 2026",
    theme: "Accurate entry, organised records",
    problem:
      "Records arrived in different formats and were filed inconsistently, so finding one contact's details took longer than it should and small typing errors crept in unnoticed.",
    action:
      "Settled on one consistent way of entering and filing each record — same fields, same order, same naming — and checked each entry as it was made rather than at the end of the day.",
    result:
      "Records became predictable to read and quicker to find. Required fields stopped being left blank, which became rule R1 in this system.",
    next: "Consistency alone did not catch missing contact details, so October focused on checking completeness, not just neatness.",
  },
  {
    month: "October 2026",
    theme: "Checking against source",
    problem:
      "Some records looked complete but did not match the documents they came from — a digit wrong in a phone number, an email missing entirely.",
    action:
      "Compared every record against its source document before trusting it, and treated a missing email or phone number as a problem to flag, not a gap to ignore.",
    result:
      "Errors were caught at entry instead of weeks later. This became the mandatory three-point source-check (rule R8) and the format checks R2 and R3.",
    next: "Checking one record at a time worked, but with thousands of records the same problems needed to be found in bulk.",
  },
  {
    month: "November 2026",
    theme: "Sorting, filtering, spotting patterns",
    problem:
      "The same kinds of problems kept recurring — duplicates, records stuck with no next action — but they were only visible one record at a time.",
    action:
      "Used sorting and filtering to group records by status, category and problem type, so duplicates and stalled records could be reviewed as a list rather than hunted individually.",
    result:
      "Recurring problems became visible as patterns with counts attached. That is the Quality Queue and rules R6 and R7 in this system.",
    next: "Once problems could be counted, the records themselves had to be linked properly to their documents and history.",
  },
  {
    month: "December 2026",
    theme: "Linked, confidential, ready for analysis",
    problem:
      "Records, documents and quality notes lived apart from each other, and it was not always clear who should be able to see contact details.",
    action:
      "Linked each record to its filed documents and its quality history, marked confidentiality on every record, and summarised the whole dataset so its quality could be reported, not just felt.",
    result:
      "The three datasets in the Dataset Atlas — records, documents and quality log — now tell one joined-up story, with contact details masked for viewers.",
    next: "The honest next step beyond the placement: keep the checks running continuously rather than as a periodic clean-up, and report the quality score monthly.",
  },
];

export interface Learning {
  no: number;
  learning: string;
  month: string;
  feature: string;
  href: string;
}

export const LEARNINGS: Learning[] = [
  { no: 1, learning: "Accurate data entry — one consistent way, every time", month: "September", feature: "Record form with required fields and validation (R1)", href: "/records/new" },
  { no: 2, learning: "Organised digital records that are quick to find", month: "September", feature: "Searchable Records register with exact counts", href: "/records" },
  { no: 3, learning: "Checking work against the source document", month: "October", feature: "Mandatory three-point source-check (R8)", href: "/records" },
  { no: 4, learning: "Spotting missing entries before they cause harm", month: "October", feature: "Missing-contact saved view (R1)", href: "/records?quality=missing-contact" },
  { no: 5, learning: "Sorting and filtering to work through records in bulk", month: "November", feature: "Sortable columns, filters and saved views", href: "/records" },
  { no: 6, learning: "Spotting inconsistent entries and duplicates", month: "November", feature: "Duplicates view and Quality Queue (R6, R7)", href: "/quality" },
  { no: 7, learning: "Validation rules that can be explained, not just enforced", month: "November", feature: "Rules Register R1–R8 with reasons and counts", href: "/rules" },
  { no: 8, learning: "Linking records, documents and quality history", month: "December", feature: "Dataset Atlas with three linked datasets", href: "/atlas" },
  { no: 9, learning: "Confidentiality — who sees what, and proving it", month: "December", feature: "Masked contacts, roles and audit trail", href: "/audit" },
];

export interface Appendix {
  letter: string;
  title: string;
  detail: string;
  kind: "Direct" | "Indirect";
  status: string;
  statusClass: string;
  href?: string;
}

export const APPENDICES: Appendix[] = [
  { letter: "A", title: "Monthly placement learning logs", detail: "September–December 2026 logs, the primary source for the Journey & Evidence section.", kind: "Direct", status: "Ready", statusClass: "tag ok", href: "/journey" },
  { letter: "B", title: "This system — live demonstration", detail: "The Checked Register itself: 2,500 fictional records, 4,200 documents, 650 quality entries, all checks working.", kind: "Direct", status: "Ready", statusClass: "tag ok", href: "/" },
  { letter: "C", title: "Validation rules register (R1–R8)", detail: "Each rule with its reason, placement month and live pass/fail counts.", kind: "Direct", status: "Ready", statusClass: "tag ok", href: "/rules" },
  { letter: "D", title: "Dataset Atlas and data dictionary", detail: "Catalogue, relationships, lineage and per-field quality profile for the three datasets.", kind: "Direct", status: "Ready", statusClass: "tag ok", href: "/atlas" },
  { letter: "E", title: "Worked example — fixing a flagged record", detail: "A record with a missing email, corrected through validation and the source-check, then stamped.", kind: "Direct", status: "Ready", statusClass: "tag ok", href: "/records?quality=missing-contact" },
  { letter: "F", title: "Confidentiality and audit evidence", detail: "Masked viewer contacts, administrator/viewer roles and the persisted audit trail.", kind: "Direct", status: "Ready", statusClass: "tag ok", href: "/audit" },
  { letter: "G", title: "Employer / sponsor judgement", detail: "Judgement from Ruman Residential Ltd on the placement work. Not yet received — this must be added before submission.", kind: "Indirect", status: "To add", statusClass: "tag bad" },
  { letter: "H", title: "Reviews and feedback during placement", detail: "Supervisor reviews and feedback gathered across the four months, referenced from the report body.", kind: "Indirect", status: "To add", statusClass: "tag warn" },
  { letter: "I", title: "Video presentation", detail: "5–15 minute recorded presentation. The guided route and full script are ready in this system — the recording itself still has to be made. No video means the placement is not passed.", kind: "Direct", status: "Script ready — record it", statusClass: "tag warn", href: "/presentation" },
];

export const LEARNING_OUTCOMES = [
  { id: "LO1", theme: "Applying subject knowledge in a real workplace", evidence: "Data-quality practice at Ruman Residential Ltd, demonstrated live in this system (Appendices B–F).", href: "/" },
  { id: "LO2", theme: "Working to professional standards and ethics", evidence: "Confidentiality marking, masked contacts, fictional sample data, audit trail (Appendix F).", href: "/audit" },
  { id: "LO3", theme: "Analysing problems and improving processes", evidence: "Month-by-month problem → action → result in Journey & Evidence (Appendix A).", href: "/journey" },
  { id: "LO4", theme: "Communicating findings to different audiences", evidence: "“In easy words” explanations throughout, plus the 10-minute video presentation (Appendix I).", href: "/presentation" },
  { id: "LO5", theme: "Reflecting on learning and planning development", evidence: "Evidence matrix of nine learnings and the honest next improvements for each month.", href: "/journey" },
];

export const PERSONAL_SKILLS = [
  { group: "1 · Self-development", items: [
    { id: "1.1", skill: "Setting goals and reviewing progress", evidence: "Monthly logs reviewed against the previous month's next improvement." },
    { id: "1.2", skill: "Learning from mistakes", evidence: "Errors caught by source-checking became rules R1–R8 instead of being repeated." },
    { id: "1.3", skill: "Managing own workload", evidence: "Bulk queues and saved views replaced one-at-a-time checking." },
  ]},
  { group: "2 · Teamwork", items: [
    { id: "2.1", skill: "Working with colleagues and supervisors", evidence: "Records filed so the next person can find and trust them; supervisor reviews (Appendix H)." },
    { id: "2.2", skill: "Sharing information responsibly", evidence: "Confidentiality markings and role-based masking (Appendix F)." },
    { id: "2.3", skill: "Accepting feedback", evidence: "Feedback across the placement months, reflected in the Journey." },
  ]},
  { group: "3 · Problem solving", items: [
    { id: "3.1", skill: "Identifying problems", evidence: "Missing, duplicate and inconsistent entries surfaced as counted queues." },
    { id: "3.2", skill: "Analysing causes", evidence: "Recurring issue types grouped and counted in the Quality Queue." },
    { id: "3.3", skill: "Implementing and checking solutions", evidence: "Fix flow with validation and source-check; quality score re-measured after fixes." },
  ]},
  { group: "4 · Communication", items: [
    { id: "4.1", skill: "Written communication", evidence: "Placement logs, this register's plain-English explanations, report synopsis." },
    { id: "4.2", skill: "Presenting to an audience", evidence: "10-minute guided video presentation route and script (Appendix I)." },
    { id: "4.3", skill: "Explaining technical ideas simply", evidence: "“In easy words” line on every section of this system." },
  ]},
];

export interface PresentStep {
  title: string;
  seconds: number;
  say: string[];
  show: string[];
  proves: string[];
  href: string;
  linkLabel: string;
}

export const PRESENTATION_STEPS: PresentStep[] = [
  {
    title: "Introduction — who I am and where I worked",
    seconds: 60,
    say: [
      "“Hello, I am Maria Ajmal. I am studying MSc Applied Data Science with Placement at the University of Sunderland. From September to December 2026 I worked as a Data Administrator at Ruman Residential Ltd.”",
      "“In this video I will show the system I built from that work. It is called The Checked Register. All the data in it is fictional sample data — using dummy data is itself part of confidentiality.”",
    ],
    show: ["Start on the Overview page. Point to the masthead: university, course, PROM07.", "Point to the byline with your name, role, employer and dates."],
    proves: ["Who you are, where you worked, and that you understand confidentiality from the first minute."],
    href: "/",
    linkLabel: "Open the Overview",
  },
  {
    title: "The problem — records that look fine but are not",
    seconds: 60,
    say: [
      "“The problem in my placement was simple. Records can look complete but still be wrong — an email missing, a phone number with one digit wrong, the same contact saved twice.”",
      "“If the data is wrong, every letter, report and decision made from it is wrong too. My job was to make records reliable.”",
    ],
    show: ["Point to the proof sheet on the Overview.", "Point to the circled missing email and the R1 margin note."],
    proves: ["You can explain the real workplace problem in easy words, with a concrete example."],
    href: "/",
    linkLabel: "Show the proof sheet",
  },
  {
    title: "The overview numbers — quality you can measure",
    seconds: 75,
    say: [
      "“This big number is the quality score for all 2,500 sample records. Underneath are the exact counts: how many records are clean, how many need attention, and how many issues are still open.”",
      "“Before, quality was a feeling. Now it is a number we can check every month and watch improve.”",
    ],
    show: ["Point to the enormous quality-score numeral.", "Run along the ledger strip: records, clean, needing attention, open issues.", "Mention the 4,200 documents and 650 quality entries linked underneath."],
    proves: ["You measure quality instead of guessing — a core data-science habit."],
    href: "/",
    linkLabel: "Open the Overview",
  },
  {
    title: "Search, filter and sort — finding records fast",
    seconds: 75,
    say: [
      "“In November I learned to work in bulk. Here I can search 2,500 records, filter by status or category, and sort any column.”",
      "“These saved views are the questions I asked every week: What needs attention? Where are the duplicates? Who is missing contact details? What is already clean?”",
    ],
    show: ["Type a search term and show the exact count change.", "Click the “Missing contact” saved view.", "Sort a column and show the page counts stay exact."],
    proves: ["Sorting and filtering skills from your November log, working live at scale."],
    href: "/records",
    linkLabel: "Open Records",
  },
  {
    title: "The quality queue — worst problems first",
    seconds: 60,
    say: [
      "“This is the quality queue. Every open issue is listed with the most serious first, so I always fix the worst problems before the small ones.”",
      "“I can select several issues, see my progress, and jump straight to the record that needs fixing.”",
    ],
    show: ["Point to the severity tags, high first.", "Tick two or three issues and show the progress bar move.", "Click a fix link to open the record."],
    proves: ["You prioritise by severity and work systematically, not randomly."],
    href: "/quality",
    linkLabel: "Open the Quality Queue",
  },
  {
    title: "Fixing a record — validation and the source-check",
    seconds: 90,
    say: [
      "“Here is a record with a missing email. I type the correct address from the source document. If I type it badly, the system stops me and explains why.”",
      "“Before I can save, I must confirm three things: I checked against the source, I compared related records, and I saved it in the correct place. This is the habit I learned in October, made impossible to skip.”",
      "“Now the record is clean, and the SOURCE CHECKED stamp shows it can be trusted.”",
    ],
    show: ["Open a flagged record and show the named issues.", "Type an invalid email first to show validation refusing it.", "Complete the three source-check boxes and save.", "Show the record now passing, or return to the proof sheet stamp."],
    proves: ["Validation, duplicate awareness and checking against source — your strongest placement learning, enforced by the system."],
    href: "/records?quality=missing-contact",
    linkLabel: "Open a record to fix",
  },
  {
    title: "Three datasets — records, documents and quality history",
    seconds: 60,
    say: [
      "“By December, the records were linked to their documents and their quality history. This Dataset Atlas shows all three datasets: 2,500 records, 4,200 documents and 650 quality entries.”",
      "“The data dictionary explains every field in easy words, and the quality profile shows which fields are weakest. Each dataset can be exported as a CSV file, ready for analysis.”",
    ],
    show: ["Show the three dataset cells with their counts.", "Switch between the browser tabs for each dataset.", "Point to one dictionary entry and one field-quality bar."],
    proves: ["You understand datasets as linked, documented assets — ready for analysis, not just stored."],
    href: "/atlas",
    linkLabel: "Open the Dataset Atlas",
  },
  {
    title: "Confidentiality — who sees what",
    seconds: 45,
    say: [
      "“Confidentiality mattered every day. A viewer sees contact details masked, like this. Only an administrator can edit. Every change is written in the audit trail, so we can always prove who did what.”",
      "“And remember, this demonstration uses fictional data only. No real personal details are in this system.”",
    ],
    show: ["Point to masked contacts or the role badge in the masthead.", "Show the audit trail table with recent actions."],
    proves: ["Professional ethics and data protection, demonstrated rather than just described."],
    href: "/audit",
    linkLabel: "Open Confidentiality & Audit",
  },
  {
    title: "Journey and closing — what I learned",
    seconds: 75,
    say: [
      "“To close: September taught me accurate entry. October taught me to check against source. November taught me to find problems in bulk. December taught me to link everything and report quality as a number.”",
      "“The lesson I take forward is simple: reliable records do not happen by luck. They happen because checking is built into the process. Thank you for watching.”",
    ],
    show: ["Scroll the four months of the Journey.", "Point to the evidence matrix mapping nine learnings to features.", "Finish back on the Overview headline: “Reliable records. Ready for analysis.”"],
    proves: ["Reflection across the whole placement and a clear professional conclusion."],
    href: "/journey",
    linkLabel: "Open Journey & Evidence",
  },
];

export const RECORDING_TIPS = [
  "Record in a quiet room, camera at eye level, and look at the camera when you say the quoted lines.",
  "Reset the demo data first (Confidentiality & Audit → Reset demo data) so the numbers match this script.",
  "Practise the clicks once without recording; keep the mouse slow and point at what you mention.",
  "Aim for about 10 minutes. The requirement is 5–15 minutes — under 5 or over 15 risks failing, and no video means not passing the placement.",
  "If you make a small mistake, keep going. A natural recording is better than a perfect script read aloud.",
  "Check the recording plays with sound before submitting, and keep a backup copy.",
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
