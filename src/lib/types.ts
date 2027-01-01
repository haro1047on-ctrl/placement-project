export type Role = "administrator" | "viewer";

export interface CompanyRecord {
  id: string;
  category: string;
  contactName: string;
  email: string;
  phone: string;
  area: string;
  postcodeDistrict: string;
  status: string;
  priority: string;
  sourceChannel: string;
  dateReceived: string;
  lastUpdated: string;
  assignedTo: string;
  documentRef: string;
  sourceChecked: boolean;
  sourceCheckedDate: string;
  confidentiality: string;
  nextAction: string;
  notes: string;
}

export interface DocumentRow {
  id: string;
  recordId: string;
  documentType: string;
  fileName: string;
  format: string;
  sizeKb: number;
  dateReceived: string;
  dateFiled: string;
  filedBy: string;
  storagePath: string;
  version: number;
  verificationStatus: string;
  confidentiality: string;
}

export interface QualityLogRow {
  id: string;
  recordId: string;
  entryType: string;
  fieldAffected: string;
  severity: string;
  detectedDate: string;
  detectedBy: string;
  ruleId: string;
  status: string;
  resolvedDate: string;
  actionTaken: string;
}

export interface AuditRow {
  id: number;
  at: string;
  actor: string;
  role: string;
  action: string;
  detail: string;
}

export interface RecordIssue {
  ruleId: string;
  field: string;
  message: string;
  severity: "high" | "medium" | "low";
}

export interface DashboardMetrics {
  totalRecords: number;
  totalDocuments: number;
  totalLogEntries: number;
  openIssues: number;
  needingAttention: number;
  cleanRecords: number;
  completeness: number;
  qualityScore: number;
  issueBreakdown: { type: string; count: number }[];
  statusBreakdown: { status: string; count: number }[];
  monthBreakdown: { month: string; count: number }[];
}

export interface Paged<T> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}

export interface RecordQuery {
  q?: string;
  status?: string;
  category?: string;
  quality?: string; // clean | attention | duplicates | missing-contact
  sort?: string;
  dir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export interface SourceCheck {
  checkedAgainstSource: boolean;
  comparedRelated: boolean;
  savedCorrectPlace: boolean;
}

export interface SessionUser {
  username: string;
  role: Role;
}
