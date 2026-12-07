import { apiClient } from "./client";
import {
  AdminDispute,
  AdminSupportTicket,
  AdminSafetyIncident,
  DisputeParty,
  DisputeMessage,
  DisputeEvidenceAttachment,
  DisputeTimelineEvent,
  DisputeStatus,
  DisputePriority,
} from "@/features/admin/types";

// ============================================================================
// Backend Contracts (Admin Disputes, Support & Safety API contract)
// Prefix: /api/v1 · Admin access token + SUPPORT permission required.
// Monetary values are decimal strings in kobo. IDs are UUIDs.
// ============================================================================

/** Case kinds returned by GET /admin/cases?kind= */
export type BackendCaseKind = "DISPUTE" | "SUPPORT" | "SAFETY";

export type BackendCasePriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type BackendCaseStatus =
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "AWAITING_RESPONSE"
  | "ESCALATED"
  | "RESOLVED";

export type BackendCaseAudience = "INTERNAL" | "PARTICIPANTS";

export type BackendCaseRecipient = "BOTH" | "CUSTOMER" | "WORKER";

export type BackendCaseResolveDecision =
  | "REFUND"
  | "PARTIAL_REFUND"
  | "RELEASE"
  | "REWORK"
  | "CLOSE";

export type BackendDisputeRuling =
  | "WORKER_FULL"
  | "SPLIT"
  | "CUSTOMER_FULL"
  | "NO_EVIDENCE";

export interface BackendCaseParty {
  id: string;
  name?: string;
  fullName?: string;
  code?: string;
  role?: string; // CUSTOMER | WORKER | ARTISAN | TALENT
  avatarUrl?: string;
  phone?: string;
  email?: string;
  totalJobs?: number;
  rating?: number;
  lifetimeValueKobo?: string | number;
  lifetimeSpendOrEarnedKobo?: string | number;
  pastDisputesCount?: number;
  disputeCount?: number;
  cancelledJobsCount?: number;
  status?: string;
  accountStatus?: string;
  payoutsFrozen?: boolean;
}

export interface BackendCaseEvidence {
  id: string;
  name?: string;
  type?: string;
  url?: string;
  description?: string;
  uploader?: string;
  uploadedAt?: string;
  createdAt?: string;
  sizeBytes?: number;
  isAfterProof?: boolean;
}

export interface BackendCaseMessage {
  id: string;
  text?: string;
  content?: string;
  audience?: string; // INTERNAL | PARTICIPANTS
  isInternal?: boolean;
  author?: {
    id?: string;
    name?: string;
    fullName?: string;
    role?: string; // CUSTOMER | WORKER | ADMIN
    avatarUrl?: string;
    isAdmin?: boolean;
  } | null;
  createdAt?: string;
  timestamp?: string;
  attachments?: BackendCaseEvidence[];
}

export interface BackendCaseTimelineEvent {
  id?: string;
  title?: string;
  label?: string;
  description?: string;
  note?: string;
  createdAt?: string;
  timestamp?: string;
  completed?: boolean;
  active?: boolean;
}

export interface BackendAdminCaseItem {
  id: string;
  reference?: string;
  caseCode?: string;
  kind?: string;
  category?: string;
  subject?: string;
  title?: string;
  summary?: string;
  description?: string;
  priority?: string;
  status?: string;
  customer?: BackendCaseParty | null;
  worker?: BackendCaseParty | null;
  requester?: BackendCaseParty | null;
  parties?: BackendCaseParty[];
  job?: {
    id?: string;
    reference?: string;
    title?: string;
    trade?: string;
    location?: string;
  } | null;
  booking?: { id?: string; reference?: string; title?: string } | null;
  transactionId?: string;
  escrowHeldKobo?: string | number;
  escrowAmountKobo?: string | number;
  disputedEscrowKobo?: string | number;
  slaBreached?: boolean;
  isSlaBreached?: boolean;
  slaRemainingMinutes?: number;
  assignedAdmin?: { id?: string; name?: string; fullName?: string } | string | null;
  assignedAdminName?: string;
  assignedToMe?: boolean;
  location?: string;
  lastMessageSnippet?: string;
  createdAt?: string;
}

export interface BackendAdminCasesListResponse {
  items: BackendAdminCaseItem[];
  totalCount: number;
  nextCursor: string | null;
}

export interface BackendAdminCasesStats {
  open?: number;
  escalated?: number;
  awaiting?: number;
  awaitingResponse?: number;
  resolved?: number;
  openDisputes?: number;
  openIncidents?: number;
  escrowHeldKobo?: string | number;
  disputedEscrowKobo?: string | number;
  disputedEscrowTotalKobo?: string | number;
  avgResolutionHours?: number;
  averageResolutionHours?: number;
}

export interface BackendAdminCaseDetailResponse extends BackendAdminCaseItem {
  booking?: {
    id?: string;
    reference?: string;
    title?: string;
    status?: string;
    totalAmountKobo?: string | number;
  } | null;
  quote?: { id?: string; reference?: string; amountKobo?: string | number } | null;
  payment?: {
    reference?: string;
    transactionId?: string;
    amountKobo?: string | number;
    status?: string;
  } | null;
  refunds?: Array<{
    id: string;
    amountKobo?: string | number;
    reason?: string;
    status?: string;
    createdAt?: string;
  }>;
  messages?: BackendCaseMessage[];
  evidence?: BackendCaseEvidence[];
  evidenceFiles?: BackendCaseEvidence[];
  timeline?: BackendCaseTimelineEvent[];
  resolution?: {
    outcome?: string;
    ruling?: string;
    reason?: string;
    resolvedAt?: string;
    resolvedBy?: string;
    workerSharePercent?: number;
  } | null;
}

export interface GetAdminCasesQueryParams {
  q?: string;
  kind?: BackendCaseKind;
  category?: string;
  priority?: BackendCasePriority;
  status?: BackendCaseStatus;
  assignedToMe?: boolean;
  limit?: number; // 1-100
  cursor?: string; // last item UUID
}

export interface GetAdminKindQueueParams {
  q?: string;
  status?: BackendCaseStatus;
  priority?: BackendCasePriority;
  limit?: number;
  cursor?: string;
}

export interface AssignCasePayload {
  adminId: string | null;
}

export interface UpdateCaseStatusPayload {
  status: Extract<BackendCaseStatus, "UNDER_REVIEW" | "AWAITING_RESPONSE">;
  note: string;
}

export interface RequestCaseInfoPayload {
  recipient: BackendCaseRecipient;
  requestedItems: string;
  responseHours: number;
}

export interface PostCaseMessagePayload {
  text: string;
  audience: BackendCaseAudience;
}

export interface EscalateCasePayload {
  adminId: string;
  reason: string;
}

export interface ResolveCasePayload {
  decision: BackendCaseResolveDecision;
  note: string;
  refundBase?: number;
}

export interface AdminCaseArbitrateDisputePayload {
  ruling: BackendDisputeRuling;
  workerSharePercent?: number;
  justification: string;
}

export interface AddCaseFindingPayload {
  note: string;
}

export interface BackendCaseActionResponse {
  success?: boolean;
  status?: string;
  message?: string;
}

// ============================================================================
// Helpers
// ============================================================================

function koboToNaira(value?: string | number | null): number {
  if (value === undefined || value === null) return 0;
  const numeric = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(numeric)) return 0;
  return Math.round(numeric / 100);
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (isNaN(date.getTime())) return value;
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function relativeTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (isNaN(date.getTime())) return "—";
  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.round(diffMs / 60000);
  if (diffMinutes < 1) return "just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.round(diffHours / 24);
  return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
}

function partyName(party?: BackendCaseParty | null): string {
  return party?.fullName || party?.name || "Unknown";
}

function resolveAssignedAdmin(item: BackendAdminCaseItem): string {
  if (item.assignedAdminName) return item.assignedAdminName;
  if (typeof item.assignedAdmin === "string" && item.assignedAdmin) {
    return item.assignedAdmin;
  }
  if (item.assignedAdmin && typeof item.assignedAdmin === "object") {
    return item.assignedAdmin.fullName || item.assignedAdmin.name || "Unassigned";
  }
  return "Unassigned";
}

function resolveAssignedAdminId(item: BackendAdminCaseItem): string | undefined {
  if (item.assignedAdmin && typeof item.assignedAdmin === "object") {
    return item.assignedAdmin.id || undefined;
  }
  return undefined;
}

function toBackendPartyRole(role?: string): DisputeParty["role"] {
  const value = (role || "").toUpperCase();
  return value === "WORKER" || value === "ARTISAN" ? "WORKER" : "CUSTOMER";
}

function toPartyRoleLabel(role?: string): AdminSupportTicket["user"]["role"] {
  const value = (role || "").toUpperCase();
  if (value === "WORKER" || value === "ARTISAN") return "Worker";
  if (value === "TALENT" || value === "LEARNER") return "Talent";
  return "Customer";
}

function normalizeCasePriority(
  raw?: string
): BackendCasePriority {
  const value = (raw || "").toUpperCase();
  if (value === "CRITICAL" || value === "URGENT") return "CRITICAL";
  if (value === "HIGH") return "HIGH";
  if (value === "LOW") return "LOW";
  return "MEDIUM";
}

function mapCasePartyToDisputeParty(
  party: BackendCaseParty | null | undefined,
  fallbackRole: "CUSTOMER" | "WORKER"
): DisputeParty {
  const lifetime =
    party?.lifetimeSpendOrEarnedKobo ?? party?.lifetimeValueKobo ?? 0;
  const status = (party?.accountStatus || party?.status || "").toUpperCase();
  return {
    id: party?.id || "",
    name: partyName(party),
    code: party?.code || "—",
    role: party?.role ? toBackendPartyRole(party.role) : fallbackRole,
    avatarUrl: party?.avatarUrl,
    phone: party?.phone,
    email: party?.email,
    totalJobs: party?.totalJobs ?? 0,
    rating: party?.rating,
    lifetimeSpendOrEarned: koboToNaira(lifetime),
    pastDisputesCount: party?.pastDisputesCount ?? party?.disputeCount ?? 0,
    cancelledJobsCount: party?.cancelledJobsCount,
    status:
      status === "SUSPENDED"
        ? "SUSPENDED"
        : status === "FLAGGED"
        ? "FLAGGED"
        : "ACTIVE",
    payoutsFrozen: party?.payoutsFrozen,
  };
}

// ── Dispute normalizers ─────────────────────────────────────────────

function normalizeDisputeStatus(raw?: string): DisputeStatus {
  const value = (raw || "").toUpperCase();
  if (value === "ESCALATED") return "ESCALATED";
  if (value === "AWAITING_RESPONSE") return "AWAITING_RESPONSE";
  if (value === "RESOLVED") return "RESOLVED";
  if (value === "SUBMITTED") return "OPEN";
  return "UNDER_REVIEW";
}

function normalizeDisputePriority(raw?: string): DisputePriority {
  return normalizeCasePriority(raw);
}

function normalizeResolutionOutcome(
  raw?: string
): AdminDispute["resolutionOutcome"] {
  const value = (raw || "").toUpperCase();
  if (value === "WORKER_FULL" || value === "RELEASE" || value === "FULL_WORKER") {
    return "FULL_WORKER";
  }
  if (value === "CUSTOMER_FULL" || value === "REFUND" || value === "FULL_CUSTOMER") {
    return "FULL_CUSTOMER";
  }
  if (value === "SPLIT" || value === "PARTIAL_REFUND" || value === "SPLIT_AGREED") {
    return "SPLIT_AGREED";
  }
  if (value === "NO_EVIDENCE") return "NO_EVIDENCE";
  return undefined;
}

function normalizeMessageAuthorRole(
  raw?: string
): DisputeMessage["author"]["role"] {
  const value = (raw || "").toUpperCase();
  if (value === "ADMIN" || value === "SUPPORT") return "ADMIN";
  if (value === "WORKER" || value === "ARTISAN") return "WORKER";
  return "CUSTOMER";
}

function mapMessageAuthorName(
  author: BackendCaseMessage["author"],
  role: DisputeMessage["author"]["role"]
): string {
  if (author?.fullName || author?.name) {
    return author.fullName || author.name || "";
  }
  if (role === "ADMIN") return "Operations Admin";
  return "Unknown";
}

function mapBackendEvidence(
  item: BackendCaseEvidence
): DisputeEvidenceAttachment {
  const typeValue = (item.type || "").toLowerCase();
  const type: DisputeEvidenceAttachment["type"] =
    typeValue === "document"
      ? "document"
      : typeValue === "video"
      ? "video"
      : typeValue === "photo" || typeValue === "image"
      ? "photo"
      : undefined;
  return {
    id: item.id,
    name: item.name || "attachment",
    url: item.url || "",
    uploadedAt: formatDateTime(item.uploadedAt || item.createdAt),
    sizeBytes: item.sizeBytes,
    uploader: item.uploader || "Unknown",
    description: item.description,
    isAfterProof: item.isAfterProof,
    type,
  };
}

function mapBackendMessage(item: BackendCaseMessage): DisputeMessage {
  const audience = (item.audience || "").toUpperCase();
  const role = normalizeMessageAuthorRole(item.author?.role);
  return {
    id: item.id,
    author: {
      name: mapMessageAuthorName(item.author, role),
      role,
      avatarUrl: item.author?.avatarUrl,
    },
    timestamp: formatDateTime(item.timestamp || item.createdAt),
    content: item.text || item.content || "",
    attachments:
      item.attachments && item.attachments.length > 0
        ? item.attachments.map(mapBackendEvidence)
        : undefined,
    isInternalAdminNote:
      item.isInternal === true || audience === "INTERNAL",
  };
}

function mapBackendTimelineEvent(
  item: BackendCaseTimelineEvent
): DisputeTimelineEvent {
  return {
    title: item.title || item.label || "Update",
    date: formatDate(item.createdAt || item.timestamp),
    description: item.description || item.note,
    completed: item.completed !== false,
    active: item.active,
  };
}

function buildResolution(
  detail: BackendAdminCaseDetailResponse
): {
  resolutionOutcome?: AdminDispute["resolutionOutcome"];
  resolutionReason?: string;
  resolvedAt?: string;
  resolvedBy?: string;
  resolutionSplit?: AdminDispute["resolutionSplit"];
} {
  const resolution = detail.resolution;
  if (!resolution) return {};

  const outcome = normalizeResolutionOutcome(
    resolution.outcome || resolution.ruling
  );

  const result: ReturnType<typeof buildResolution> = {
    resolutionOutcome: outcome,
    resolutionReason: resolution.reason,
    resolvedAt: resolution.resolvedAt
      ? formatDate(resolution.resolvedAt)
      : undefined,
    resolvedBy: resolution.resolvedBy,
  };

  if (outcome === "SPLIT_AGREED" && typeof resolution.workerSharePercent === "number") {
    const total = koboToNaira(
      detail.escrowHeldKobo ??
        detail.escrowAmountKobo ??
        detail.booking?.totalAmountKobo
    );
    const workerAmount = Math.round((total * resolution.workerSharePercent) / 100);
    result.resolutionSplit = {
      workerPercentage: resolution.workerSharePercent,
      customerPercentage: 100 - resolution.workerSharePercent,
      workerAmount,
      customerAmount: total - workerAmount,
      platformFee: 0,
    };
  }

  return result;
}

export function mapBackendCaseToAdminDispute(
  detail: BackendAdminCaseDetailResponse
): AdminDispute {
  const raw = detail as any;
  const bookingRec = raw.bookingIdRecord || detail.booking;
  const evidenceSource =
    detail.evidenceFiles ||
    detail.evidence ||
    (Array.isArray(raw.mediaIds)
      ? raw.mediaIds.map((id: string) => ({ id, url: `/api/v1/media/${id}/url`, name: "Evidence" }))
      : []);
  const messages = (detail.messages || raw.CaseMessage_caseId || []).map(mapBackendMessage);
  const timeline = (detail.timeline || raw.CaseEvent_caseId || []).map(mapBackendTimelineEvent);
  const resolution = buildResolution(detail);
  const customerParty = detail.customer || bookingRec?.customerIdRecord || raw.userIdRecord;
  const workerParty = detail.worker || bookingRec?.artisanIdRecord;
  const primaryPayment = detail.payment || bookingRec?.Payment_bookingId?.[0];

  return {
    id: detail.id,
    title: detail.title || detail.subject || detail.category || "Dispute case",
    jobId: detail.job?.id || bookingRec?.job?.id || bookingRec?.id || "—",
    jobTitle: detail.job?.title || bookingRec?.job?.title || bookingRec?.title || "",
    transactionId:
      detail.transactionId ||
      primaryPayment?.transactionId ||
      primaryPayment?.reference ||
      "—",
    escrowAmount: koboToNaira(
      detail.escrowHeldKobo ??
        detail.escrowAmountKobo ??
        bookingRec?.totalAmountKobo ??
        bookingRec?.total
    ),
    openedDate: formatDate(detail.createdAt),
    priority: normalizeDisputePriority(detail.priority),
    status: normalizeDisputeStatus(detail.status),
    assignedAdmin: resolveAssignedAdmin(detail),
    assignedAdminId: resolveAssignedAdminId(detail),
    customer: mapCasePartyToDisputeParty(customerParty, "CUSTOMER"),
    worker: mapCasePartyToDisputeParty(workerParty, "WORKER"),
    ...resolution,
    messages,
    evidenceFiles: evidenceSource.map(mapBackendEvidence),
    timeline,
  };
}

export function mapBackendCaseToAdminDisputeSummary(
  item: BackendAdminCaseItem
): AdminDispute {
  const raw = item as any;
  const bookingRec = raw.bookingIdRecord || item.booking;
  const customerParty = item.customer || bookingRec?.customerIdRecord || raw.userIdRecord;
  const workerParty = item.worker || bookingRec?.artisanIdRecord;

  return {
    id: item.id,
    title: item.title || item.subject || item.category || "Dispute case",
    jobId: item.job?.id || bookingRec?.job?.id || bookingRec?.id || "—",
    jobTitle: item.job?.title || bookingRec?.job?.title || bookingRec?.title || "",
    transactionId: item.transactionId || "—",
    escrowAmount: koboToNaira(
      item.escrowHeldKobo ?? item.escrowAmountKobo ?? item.disputedEscrowKobo ?? bookingRec?.total
    ),
    openedDate: formatDate(item.createdAt),
    priority: normalizeDisputePriority(item.priority),
    status: normalizeDisputeStatus(item.status),
    assignedAdmin: resolveAssignedAdmin(item),
    assignedAdminId: resolveAssignedAdminId(item),
    customer: mapCasePartyToDisputeParty(customerParty, "CUSTOMER"),
    worker: mapCasePartyToDisputeParty(workerParty, "WORKER"),
    messages: [],
    evidenceFiles: [],
    timeline: [],
  };
}

// ── Support ticket normalizers ──────────────────────────────────────

const SUPPORT_CATEGORIES: AdminSupportTicket["category"][] = [
  "Withdrawal",
  "Payments",
  "Dispute",
  "Verification",
  "Account Safety",
  "Apprenticeship",
  "Reviews",
  "Programmes",
];

function normalizeSupportCategory(
  raw?: string
): AdminSupportTicket["category"] {
  if (!raw) return "Payments";
  const value = raw.toUpperCase().replace(/[\s_-]+/g, " ");
  const direct = SUPPORT_CATEGORIES.find(
    (c) => c.toUpperCase() === value
  );
  if (direct) return direct;
  if (value.includes("WITHDRAW")) return "Withdrawal";
  if (value.includes("PAY") || value.includes("BILLING") || value.includes("TRANSACTION")) {
    return "Payments";
  }
  if (value.includes("DISPUTE")) return "Dispute";
  if (value.includes("VERIF") || value.includes("KYC")) return "Verification";
  if (value.includes("SAFETY") || value.includes("ACCOUNT") || value.includes("SECURITY")) {
    return "Account Safety";
  }
  if (value.includes("APPRENTIC") || value.includes("TALENT")) return "Apprenticeship";
  if (value.includes("REVIEW") || value.includes("RATING")) return "Reviews";
  if (value.includes("PROGRAMME") || value.includes("PROGRAM")) return "Programmes";
  return "Payments";
}

function normalizeSupportPriority(
  raw?: string
): AdminSupportTicket["priority"] {
  const priority = normalizeCasePriority(raw);
  if (priority === "CRITICAL") return "Urgent";
  if (priority === "HIGH") return "High";
  if (priority === "LOW") return "Low";
  return "Medium";
}

function normalizeSupportStatus(
  raw?: string
): AdminSupportTicket["status"] {
  const value = (raw || "").toUpperCase();
  if (value === "RESOLVED" || value === "CLOSED") return "Resolved";
  if (value === "AWAITING_RESPONSE") return "Waiting for user";
  if (value === "UNDER_REVIEW" || value === "ESCALATED") return "In Progress";
  return "Open";
}

export function mapBackendCaseToAdminSupportTicket(
  item: BackendAdminCaseItem
): AdminSupportTicket {
  const userParty = item.requester || item.customer || item.worker;
  return {
    id: item.id,
    user: {
      name: partyName(userParty),
      role: toPartyRoleLabel(userParty?.role),
      avatarUrl: userParty?.avatarUrl,
      code: userParty?.code || "—",
    },
    subject: item.subject || item.title || "Support request",
    category: normalizeSupportCategory(item.category),
    priority: normalizeSupportPriority(item.priority),
    status: normalizeSupportStatus(item.status),
    assignedAdmin: resolveAssignedAdmin(item),
    createdAt: formatDateTime(item.createdAt),
    waitTime: relativeTime(item.createdAt),
    isBreachedSLA: Boolean(item.slaBreached ?? item.isSlaBreached),
    slaRemainingMinutes: item.slaRemainingMinutes,
    lastMessageSnippet: item.lastMessageSnippet || item.summary || "",
    jobId: item.job?.id,
    transactionId: item.transactionId,
  };
}

// ── Safety incident normalizers ─────────────────────────────────────

const SAFETY_CATEGORIES: AdminSafetyIncident["category"][] = [
  "Conduct",
  "Damage",
  "Theft",
  "Harassment",
  "Safety",
];

function normalizeSafetyCategory(
  raw?: string
): AdminSafetyIncident["category"] {
  if (!raw) return "Safety";
  const value = raw.toUpperCase().replace(/[\s_-]+/g, " ").trim();
  const direct = SAFETY_CATEGORIES.find((c) => c.toUpperCase() === value);
  if (direct) return direct;
  if (value.includes("CONDUCT") || value.includes("ABUSE") || value.includes("THREAT")) {
    return "Conduct";
  }
  if (value.includes("DAMAGE") || value.includes("PROPERTY")) return "Damage";
  if (value.includes("THEFT") || value.includes("STEAL")) return "Theft";
  if (value.includes("HARASS") || value.includes("ASSAULT") || value.includes("ALTERCATION")) {
    return "Harassment";
  }
  return "Safety";
}

function normalizeSafetyPriority(
  raw?: string
): AdminSafetyIncident["priority"] {
  const priority = normalizeCasePriority(raw);
  if (priority === "CRITICAL") return "Critical";
  if (priority === "HIGH") return "High";
  if (priority === "LOW") return "Low";
  return "Medium";
}

function normalizeSafetyStatus(
  raw?: string
): AdminSafetyIncident["status"] {
  const value = (raw || "").toUpperCase();
  if (value === "RESOLVED" || value === "CLOSED") return "Resolved";
  if (value === "ESCALATED") return "Escalated";
  if (value === "UNDER_REVIEW" || value === "AWAITING_RESPONSE") {
    return "Investigating";
  }
  return "Open";
}

export function mapBackendCaseToAdminSafetyIncident(
  item: BackendAdminCaseItem
): AdminSafetyIncident {
  const party =
    item.requester || item.customer || item.worker || item.parties?.[0];
  const priority = normalizeSafetyPriority(item.priority);
  const status = normalizeSafetyStatus(item.status);
  return {
    id: item.id,
    party: {
      name: partyName(party),
      code: party?.code || "—",
      role: toPartyRoleLabel(party?.role),
    },
    title: item.title || item.subject || "Safety incident",
    priority,
    category: normalizeSafetyCategory(item.category),
    jobId: item.job?.id,
    status,
    assignedAdmin: resolveAssignedAdmin(item),
    reportedDate: formatDateTime(item.createdAt),
    description: item.description || item.summary || "",
    location: item.location || item.job?.location || "—",
    isCriticalAlert: priority === "Critical" && status !== "Resolved",
  };
}

// ============================================================================
// API Client Functions
// ============================================================================

/**
 * 1. Support case KPIs
 * GET /api/v1/admin/cases/stats
 */
export async function getAdminCasesStatsApi(): Promise<BackendAdminCasesStats> {
  return apiClient.get<BackendAdminCasesStats>("/admin/cases/stats");
}

/**
 * 2. Search all support case kinds
 * GET /api/v1/admin/cases?q=&kind=&category=&priority=&status=&assignedToMe=&limit=&cursor=
 */
export async function getAdminCasesApi(
  params?: GetAdminCasesQueryParams
): Promise<BackendAdminCasesListResponse> {
  const queryParams: Record<string, string | number | boolean> = {};
  if (params?.q) queryParams.q = params.q.trim();
  if (params?.kind) queryParams.kind = params.kind;
  if (params?.category) queryParams.category = params.category;
  if (params?.priority) queryParams.priority = params.priority;
  if (params?.status) queryParams.status = params.status;
  if (typeof params?.assignedToMe === "boolean") {
    queryParams.assignedToMe = params.assignedToMe;
  }
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<
    BackendAdminCasesListResponse | BackendAdminCaseItem[]
  >("/admin/cases", { params: queryParams });

  if (Array.isArray(res)) {
    return { items: res, totalCount: res.length, nextCursor: null };
  }
  return {
    items: res.items || [],
    totalCount: res.totalCount ?? res.items?.length ?? 0,
    nextCursor: res.nextCursor || null,
  };
}

/**
 * 3. Dispute-specific queue
 * GET /api/v1/admin/disputes?q=&status=&priority=&limit=&cursor=
 */
export async function getAdminDisputesApi(
  params?: GetAdminKindQueueParams
): Promise<BackendAdminCasesListResponse> {
  return getKindQueue("/admin/disputes", params);
}

/**
 * 4. Safety incident queue
 * GET /api/v1/admin/incidents?q=&status=&priority=&limit=&cursor=
 */
export async function getAdminIncidentsApi(
  params?: GetAdminKindQueueParams
): Promise<BackendAdminCasesListResponse> {
  return getKindQueue("/admin/incidents", params);
}

async function getKindQueue(
  path: string,
  params?: GetAdminKindQueueParams
): Promise<BackendAdminCasesListResponse> {
  const queryParams: Record<string, string | number> = {};
  if (params?.q) queryParams.q = params.q.trim();
  if (params?.status) queryParams.status = params.status;
  if (params?.priority) queryParams.priority = params.priority;
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<
    BackendAdminCasesListResponse | BackendAdminCaseItem[]
  >(path, { params: queryParams });

  if (Array.isArray(res)) {
    return { items: res, totalCount: res.length, nextCursor: null };
  }
  return {
    items: res.items || [],
    totalCount: res.totalCount ?? res.items?.length ?? 0,
    nextCursor: res.nextCursor || null,
  };
}

/**
 * 5. Shared case detail (disputes, support tickets & incidents)
 * GET /api/v1/admin/cases/{caseId}
 */
export async function getAdminCaseDetailApi(
  caseId: string
): Promise<BackendAdminCaseDetailResponse> {
  return apiClient.get<BackendAdminCaseDetailResponse>(
    `/admin/cases/${encodeURIComponent(caseId)}`
  );
}

/**
 * 6. Assign or unassign a case
 * POST /api/v1/admin/cases/{caseId}/assign
 */
export async function assignCaseApi(
  caseId: string,
  adminId: string | null
): Promise<BackendCaseActionResponse> {
  return apiClient.post<BackendCaseActionResponse>(
    `/admin/cases/${encodeURIComponent(caseId)}/assign`,
    { adminId }
  );
}

/**
 * 7. Move a case between review states
 * PATCH /api/v1/admin/cases/{caseId}/status
 */
export async function updateCaseStatusApi(
  caseId: string,
  status: UpdateCaseStatusPayload["status"],
  note: string
): Promise<BackendCaseActionResponse> {
  return apiClient.patch<BackendCaseActionResponse>(
    `/admin/cases/${encodeURIComponent(caseId)}/status`,
    { status, note }
  );
}

/**
 * 8. Request information / evidence from case parties
 * POST /api/v1/admin/cases/{caseId}/request-info
 */
export async function requestCaseInfoApi(
  caseId: string,
  recipient: BackendCaseRecipient,
  requestedItems: string,
  responseHours: number
): Promise<BackendCaseActionResponse> {
  return apiClient.post<BackendCaseActionResponse>(
    `/admin/cases/${encodeURIComponent(caseId)}/request-info`,
    { recipient, requestedItems, responseHours }
  );
}

/**
 * 9. Post an internal or participant-visible case message
 * POST /api/v1/admin/cases/{caseId}/messages
 */
export async function postCaseMessageApi(
  caseId: string,
  text: string,
  audience: BackendCaseAudience
): Promise<BackendCaseActionResponse> {
  return apiClient.post<BackendCaseActionResponse>(
    `/admin/cases/${encodeURIComponent(caseId)}/messages`,
    { text, audience }
  );
}

/**
 * 10. Escalate a case to a senior admin
 * POST /api/v1/admin/cases/{caseId}/escalate
 */
export async function escalateCaseApi(
  caseId: string,
  adminId: string,
  reason: string
): Promise<BackendCaseActionResponse> {
  return apiClient.post<BackendCaseActionResponse>(
    `/admin/cases/${encodeURIComponent(caseId)}/escalate`,
    { adminId, reason }
  );
}

/**
 * 11. Resolve a case through the escrow/refund ledger
 * POST /api/v1/admin/cases/{caseId}/resolve
 */
export async function resolveCaseApi(
  caseId: string,
  decision: BackendCaseResolveDecision,
  note: string,
  refundBaseKobo?: number
): Promise<BackendCaseActionResponse> {
  const body: ResolveCasePayload = { decision, note };
  if (typeof refundBaseKobo === "number") body.refundBase = refundBaseKobo;
  return apiClient.post<BackendCaseActionResponse>(
    `/admin/cases/${encodeURIComponent(caseId)}/resolve`,
    body
  );
}

/**
 * 12. Arbitrate a dispute (dispute-only ruling)
 * POST /api/v1/admin/disputes/{caseId}/arbitrate
 */
export async function arbitrateDisputeApi(
  caseId: string,
  ruling: BackendDisputeRuling,
  justification: string,
  workerSharePercent?: number
): Promise<BackendCaseActionResponse> {
  const body: AdminCaseArbitrateDisputePayload = { ruling, justification };
  if (typeof workerSharePercent === "number") {
    body.workerSharePercent = workerSharePercent;
  }
  return apiClient.post<BackendCaseActionResponse>(
    `/admin/disputes/${encodeURIComponent(caseId)}/arbitrate`,
    body
  );
}

/**
 * 13. Add an investigation finding to a safety incident
 * POST /api/v1/admin/cases/{caseId}/findings
 */
export async function addCaseFindingApi(
  caseId: string,
  note: string
): Promise<BackendCaseActionResponse> {
  return apiClient.post<BackendCaseActionResponse>(
    `/admin/cases/${encodeURIComponent(caseId)}/findings`,
    { note }
  );
}
