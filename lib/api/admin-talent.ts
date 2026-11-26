import { apiClient } from "./client";
import {
  AdminActiveTalent,
  AdminApprenticeshipPayment,
  AdminApprenticeshipPaymentSummary,
  AdminApprenticeshipProgramme,
  AdminApprenticeshipProgrammeStatus,
  AdminMasterArtisan,
  AdminTalentApplication,
  AdminTalentApplicationStatus,
  AdminTrainingRefund,
} from "@/features/admin/types";

// ============================================================================
// Backend Contracts (Admin Talent & Apprenticeship API contract)
// Prefix: /api/v1 · Admin access token + admin role required.
// Training payment and refund operations also require finance permission.
// Monetary values are decimal strings in kobo. IDs are UUIDs.
// ============================================================================

export type BackendTrainingApplicationStatus =
  | "PENDING"
  | "REVIEWING"
  | "SHORTLISTED"
  | "VERIFIED"
  | "REJECTED"
  | "NEEDS_INFO";

export type BackendTrainingProgramStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "PAUSED"
  | "CLOSED";

export type BackendTrainingPaymentStatus =
  | "PENDING"
  | "PAID"
  | "IN_ESCROW"
  | "OVERDUE"
  | "REFUNDED";

export interface BackendTrainingParty {
  id?: string;
  code?: string;
  name?: string;
  fullName?: string;
  email?: string;
  phone?: string;
  avatarUrl?: string;
  location?: string;
  city?: string;
  state?: string;
}

export interface BackendTrainingTradeRef {
  id?: string;
  name?: string;
  title?: string;
}

export interface BackendTrainingProgramRef {
  id?: string;
  title?: string;
  name?: string;
  cohort?: string;
  cohortName?: string;
  trade?: BackendTrainingTradeRef | string | null;
  tradeId?: string;
  tradeName?: string;
  masterArtisan?: BackendTrainingParty | null;
  mentor?: BackendTrainingParty | null;
  artisan?: BackendTrainingParty | null;
  durationMonths?: number | string;
  duration?: string | number;
  feeKobo?: string | number;
  fee?: string | number;
  capacity?: number;
  acceptedCount?: number;
  enrolledCount?: number;
  openSlots?: number;
  location?: string;
  status?: string;
  startDate?: string;
  startedAt?: string;
  admissionsPaused?: boolean;
  escrowPoolKobo?: string | number;
}

export interface BackendTrainingApplicationItem {
  id: string;
  reference?: string;
  talent?: BackendTrainingParty | null;
  applicant?: BackendTrainingParty | null;
  user?: BackendTrainingParty | null;
  program?: BackendTrainingProgramRef | null;
  programme?: BackendTrainingProgramRef | null;
  trade?: BackendTrainingTradeRef | string | null;
  tradeId?: string;
  tradeName?: string;
  appliedAt?: string;
  createdAt?: string;
  artisan?: BackendTrainingParty | null;
  artisanId?: string;
  artisanName?: string;
  status?: string;
  applicationStatus?: string;
  artisanStatus?: string;
  adminReviewStatus?: string;
  location?: string;
  education?: string;
  motivation?: string;
  experience?: string;
  refereeName?: string;
  refereeContact?: string;
  guardianName?: string;
  guardianContact?: string;
  answers?:
    | Array<{ question?: string; label?: string; answer?: string; value?: string }>
    | Record<string, unknown>;
  workMedia?: Array<{ id?: string; name?: string; label?: string; url?: string; type?: string }>;
  media?: Array<{ id?: string; name?: string; label?: string; url?: string; type?: string }>;
  enrollment?: { id?: string; status?: string; enrolledAt?: string; createdAt?: string } | null;
  enrollmentStatus?: string;
  notes?: Array<{
    id?: string;
    note?: string;
    text?: string;
    authorName?: string;
    author?: { fullName?: string; name?: string } | null;
    createdAt?: string;
  }>;
  adminNotes?: Array<{
    id?: string;
    note?: string;
    text?: string;
    authorName?: string;
    author?: { fullName?: string; name?: string } | null;
    createdAt?: string;
  }>;
}

export interface BackendTrainingActiveTalentItem {
  id: string;
  talent?: BackendTrainingParty | null;
  apprentice?: BackendTrainingParty | null;
  mentor?: BackendTrainingParty | null;
  masterArtisan?: BackendTrainingParty | null;
  program?: BackendTrainingProgramRef | null;
  programme?: BackendTrainingProgramRef | null;
  trade?: BackendTrainingTradeRef | string | null;
  tradeId?: string;
  tradeName?: string;
  location?: string;
  status?: string;
  progressPercent?: number | string;
  progress?: number | string;
  trainingProgressPercent?: number | string;
  attendancePercent?: number | string;
  attendance?: number | string;
  currentMonth?: number;
  totalMonths?: number;
  monthsCompleted?: number;
  monthsTotal?: number;
  milestonesCompleted?: number;
  milestonesTotal?: number;
  enrolledAt?: string;
  createdAt?: string;
}

export interface BackendTrainingMasterArtisanItem {
  id: string;
  user?: BackendTrainingParty | null;
  artisan?: BackendTrainingParty | null;
  name?: string;
  fullName?: string;
  userId?: string;
  trade?: BackendTrainingTradeRef | string | null;
  tradeId?: string;
  tradeName?: string;
  location?: string;
  rating?: number | string;
  ratingCount?: number;
  reviewsCount?: number;
  completedJobsCount?: number;
  completedJobs?: number;
  jobsTotal?: number;
  verifiedApprenticesCount?: number;
  verifiedApprentices?: number;
  activeApprenticesCount?: number;
  activeApprentices?: number;
  activeProgrammesCount?: number;
  programmesCount?: number;
  programmes?: number;
  trainingFeesTotalKobo?: string | number;
  trainingFeeTotalKobo?: string | number;
  totalRevenueKobo?: string | number;
  status?: string;
}

export interface BackendTrainingProgramItem extends BackendTrainingProgramRef {
  id: string;
}

export interface BackendTrainingPaymentItem {
  id: string;
  talent?: BackendTrainingParty | null;
  apprentice?: BackendTrainingParty | null;
  program?: BackendTrainingProgramRef | null;
  programme?: BackendTrainingProgramRef | null;
  mentor?: BackendTrainingParty | null;
  masterArtisan?: BackendTrainingParty | null;
  slot?: string;
  slotNumber?: number;
  capacity?: number;
  tuitionKobo?: string | number;
  totalFeeKobo?: string | number;
  totalKobo?: string | number;
  paidAmountKobo?: string | number;
  paidKobo?: string | number;
  outstandingAmountKobo?: string | number;
  outstandingKobo?: string | number;
  escrowKobo?: string | number;
  heldEscrowKobo?: string | number;
  releasedKobo?: string | number;
  milestoneReleasesKobo?: string | number;
  refundedKobo?: string | number;
  refundAmountKobo?: string | number;
  nextDueAt?: string | null;
  reservationDeadline?: string | null;
  lastPaidAt?: string;
  status?: string;
}

export interface BackendTrainingPaymentsSummary {
  totalFeesPaidKobo?: string | number;
  totalPaidKobo?: string | number;
  escrowKobo?: string | number;
  escrowHeldKobo?: string | number;
  releasedKobo?: string | number;
  totalReleasedKobo?: string | number;
  overdueCount?: number;
}

export interface BackendTrainingRefundItem {
  id: string;
  talent?: BackendTrainingParty | null;
  apprentice?: BackendTrainingParty | null;
  program?: BackendTrainingProgramRef | null;
  programme?: BackendTrainingProgramRef | null;
  amountKobo?: string | number;
  refundAmountKobo?: string | number;
  reason?: string;
  status?: string;
  requestedAt?: string;
  createdAt?: string;
  decidedAt?: string;
}

interface BackendListEnvelope<T> {
  items?: T[];
  data?: T[];
  results?: T[];
  totalCount?: number;
  total?: number;
  nextCursor?: string | null;
  cursor?: string | null;
}

export type BackendTrainingApplicationsListResponse =
  BackendListEnvelope<BackendTrainingApplicationItem>;
export type BackendTrainingActiveTalentsListResponse =
  BackendListEnvelope<BackendTrainingActiveTalentItem>;
export type BackendTrainingMasterArtisansListResponse =
  BackendListEnvelope<BackendTrainingMasterArtisanItem>;
export type BackendTrainingProgramsListResponse =
  BackendListEnvelope<BackendTrainingProgramItem>;
export type BackendTrainingRefundsListResponse =
  BackendListEnvelope<BackendTrainingRefundItem>;

export interface BackendTrainingPaymentsListResponse
  extends BackendListEnvelope<BackendTrainingPaymentItem> {
  summary?: BackendTrainingPaymentsSummary;
}

// ============================================================================
// Query params
// ============================================================================

export interface GetAdminTrainingApplicationsParams {
  q?: string;
  tradeId?: string;
  status?: BackendTrainingApplicationStatus | "ALL";
  limit?: number;
  cursor?: string;
}

export interface GetAdminTrainingListParams {
  q?: string;
  tradeId?: string;
  limit?: number;
  cursor?: string;
}

export interface GetAdminTrainingProgramsParams extends GetAdminTrainingListParams {
  status?: BackendTrainingProgramStatus | "ALL";
}

export interface GetAdminTrainingPaymentsParams {
  q?: string;
  status?: BackendTrainingPaymentStatus | "ALL";
  limit?: number;
  cursor?: string;
}

export interface GetAdminTrainingRefundsParams {
  limit?: number;
  cursor?: string;
}

export interface ReviewAdminTrainingApplicationPayload {
  status: BackendTrainingApplicationStatus;
  note?: string;
}

export interface UpdateAdminTrainingProgramControlsPayload {
  capacity?: number;
  admissionsPaused?: boolean;
  status?: BackendTrainingProgramStatus;
}

export interface DecideAdminTrainingRefundPayload {
  approve: boolean;
  reason?: string;
  amount?: number;
}

// ============================================================================
// Helpers
// ============================================================================

function toKobo(value?: string | number | null): number {
  if (value === undefined || value === null || value === "") return 0;
  const numeric = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(numeric)) return 0;
  return Math.round(numeric);
}

function toNumber(value?: string | number | null, fallback = 0): number {
  if (value === undefined || value === null || value === "") return fallback;
  const numeric = typeof value === "string" ? parseFloat(value) : value;
  if (typeof numeric !== "number" || isNaN(numeric)) return fallback;
  return numeric;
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

function partyName(party?: BackendTrainingParty | null): string {
  return party?.fullName || party?.name || "Unknown";
}

function partyId(party?: BackendTrainingParty | null): string {
  return party?.id || party?.code || "";
}

function partyLocation(party?: BackendTrainingParty | null): string {
  if (!party) return "";
  if (party.location) return party.location;
  return [party.city, party.state].filter(Boolean).join(" — ");
}

function resolveTradeName(
  trade?: BackendTrainingTradeRef | string | null,
  fallback?: string
): string {
  if (typeof trade === "string" && trade) return trade;
  if (trade && typeof trade === "object") {
    return trade.name || trade.title || fallback || "—";
  }
  return fallback || "—";
}

function resolveTradeId(
  trade?: BackendTrainingTradeRef | string | null,
  fallback?: string
): string | undefined {
  if (trade && typeof trade === "object" && trade.id) return trade.id;
  return fallback || undefined;
}

function resolveProgram(application: {
  program?: BackendTrainingProgramRef | null;
  programme?: BackendTrainingProgramRef | null;
}): BackendTrainingProgramRef | null {
  return application.program || application.programme || null;
}

function composeProgrammeLabel(program?: BackendTrainingProgramRef | null): string {
  if (!program) return "—";
  const title = program.title || program.name || "—";
  const cohort = program.cohort || program.cohortName;
  return cohort ? `${title} — ${cohort}` : title;
}

function normalizeApplicationStatus(raw?: string): AdminTalentApplicationStatus {
  const value = (raw || "").toUpperCase().replace(/[\s-]/g, "_");
  if (value === "PENDING") return "PENDING";
  if (value === "REVIEWING" || value === "IN_REVIEW" || value === "UNDER_REVIEW") return "REVIEWING";
  if (value === "SHORTLISTED") return "SHORTLISTED";
  if (value === "VERIFIED" || value === "ACCEPTED" || value === "APPROVED") return "VERIFIED";
  if (value === "REJECTED" || value === "DECLINED") return "REJECTED";
  if (value === "NEEDS_INFO" || value === "NEEDS_INFORMATION") return "NEEDS_INFO";
  return "PENDING";
}

function normalizeProgramStatus(raw?: string): AdminApprenticeshipProgrammeStatus {
  const value = (raw || "").toUpperCase();
  if (value === "DRAFT") return "DRAFT";
  if (value === "PAUSED") return "PAUSED";
  if (value === "CLOSED" || value === "COMPLETED" || value === "ARCHIVED") return "CLOSED";
  return "PUBLISHED";
}

function normalizePaymentStatus(raw?: string): AdminApprenticeshipPayment["status"] {
  const value = (raw || "").toUpperCase().replace(/[\s-]/g, "_");
  if (value === "PAID" || value === "PAID_IN_FULL") return "PAID";
  if (value === "IN_ESCROW" || value === "ESCROW") return "IN_ESCROW";
  if (value === "OVERDUE") return "OVERDUE";
  if (value === "REFUNDED") return "REFUNDED";
  return "PENDING";
}

function normalizeActiveTalentStatus(raw?: string): AdminActiveTalent["status"] {
  const value = (raw || "").toUpperCase().replace(/[\s-]/g, "_");
  if (value === "PENDING_COMPLETION" || value === "COMPLETED" || value === "PENDING_GRADUATION") {
    return "Pending Completion";
  }
  if (value === "ON_HOLD" || value === "PAUSED" || value === "SUSPENDED") return "On Hold";
  return "Active";
}

function normalizeArtisanStatus(raw?: string): AdminMasterArtisan["status"] {
  const value = (raw || "").toUpperCase().replace(/[\s-]/g, "_");
  if (value === "SUSPENDED" || value === "BLOCKED") return "Suspended";
  if (value === "PENDING" || value === "PENDING_REVIEW" || value === "UNDER_REVIEW") {
    return "Pending Review";
  }
  return "Active";
}

function normalizeList<T>(
  res: BackendListEnvelope<T> | T[]
): { items: T[]; totalCount: number; nextCursor: string | null } {
  if (Array.isArray(res)) {
    return { items: res, totalCount: res.length, nextCursor: null };
  }
  const items = res.items || res.data || res.results || [];
  return {
    items,
    totalCount: res.totalCount ?? res.total ?? items.length,
    nextCursor: res.nextCursor || res.cursor || null,
  };
}

/** Extract a 1-based progress denominator for training month display. */
function resolveMonthProgress(item: BackendTrainingActiveTalentItem): {
  currentMonth: number;
  totalMonths: number;
  progressPercent: number;
} {
  const program = resolveProgram(item);
  const progressPercent = toNumber(
    item.progressPercent ?? item.progress ?? item.trainingProgressPercent,
    0
  );
  const totalMonths = toNumber(
    item.totalMonths ?? item.monthsTotal ?? program?.durationMonths,
    0
  );
  const explicitCurrent = toNumber(item.currentMonth ?? item.monthsCompleted, 0);
  const currentMonth =
    explicitCurrent > 0
      ? explicitCurrent
      : totalMonths > 0
      ? Math.round((progressPercent / 100) * totalMonths)
      : 0;
  return { currentMonth, totalMonths, progressPercent };
}

// ============================================================================
// Mappers (backend → admin domain)
// ============================================================================

export function mapBackendApplicationToAdminTalentApplication(
  item: BackendTrainingApplicationItem
): AdminTalentApplication {
  const talent = item.talent || item.applicant || item.user || null;
  const program = resolveProgram(item);
  const artisan = item.artisan;
  const adminReviewStatus = item.adminReviewStatus || item.status || item.applicationStatus;
  const location =
    item.location ||
    partyLocation(talent) ||
    program?.location ||
    "";

  const rawAnswers = item.answers;
  const answers = Array.isArray(rawAnswers)
    ? rawAnswers
        .map((entry) => ({
          question: entry.question || entry.label || "",
          answer: entry.answer || entry.value || "",
        }))
        .filter((entry) => entry.question || entry.answer)
    : undefined;

  const rawMedia = item.workMedia || item.media || [];
  const workMedia = rawMedia.map((entry) => ({
    id: entry.id,
    name: entry.name || entry.label || "Attachment",
    url: entry.url,
    type: entry.type,
  }));

  const rawNotes = item.notes || item.adminNotes || [];
  const notes = rawNotes.map((entry) => ({
    id: entry.id,
    note: entry.note || entry.text || "",
    authorName: entry.authorName || entry.author?.fullName || entry.author?.name,
    createdAt: entry.createdAt,
  }));

  const enrollment = item.enrollment
    ? {
        id: item.enrollment.id,
        status: item.enrollment.status || item.enrollmentStatus,
        enrolledAt: item.enrollment.enrolledAt || item.enrollment.createdAt,
      }
    : item.enrollmentStatus
    ? { status: item.enrollmentStatus }
    : null;

  return {
    id: item.id,
    reference: item.reference,
    talentName: partyName(talent),
    talentId: partyId(talent),
    avatarUrl: talent?.avatarUrl,
    trade: resolveTradeName(item.trade, item.tradeName || program?.tradeName),
    tradeId: resolveTradeId(item.trade, item.tradeId || program?.tradeId),
    programme: composeProgrammeLabel(program),
    programmeId: program?.id,
    location,
    appliedDate: formatDate(item.appliedAt || item.createdAt),
    status: normalizeApplicationStatus(adminReviewStatus),
    artisanName: item.artisanName || (artisan ? partyName(artisan) : undefined),
    artisanId: item.artisanId || (artisan ? partyId(artisan) : undefined),
    phone: talent?.phone,
    email: talent?.email,
    education: item.education,
    motivation: item.motivation,
    experience: item.experience,
    refereeName: item.refereeName || item.guardianName,
    refereeContact: item.refereeContact || item.guardianContact,
    answers,
    workMedia,
    notes,
    enrollment,
  };
}

export function mapBackendActiveTalentToAdminActiveTalent(
  item: BackendTrainingActiveTalentItem
): AdminActiveTalent {
  const talent = item.talent || item.apprentice || null;
  const mentor = item.mentor || item.masterArtisan || null;
  const program = resolveProgram(item);
  const { currentMonth, totalMonths, progressPercent } = resolveMonthProgress(item);

  return {
    id: item.id,
    talentName: partyName(talent),
    talentId: partyId(talent),
    avatarUrl: talent?.avatarUrl,
    trade: resolveTradeName(item.trade, item.tradeName || program?.tradeName),
    tradeId: resolveTradeId(item.trade, item.tradeId || program?.tradeId),
    programme: composeProgrammeLabel(program),
    programmeId: program?.id,
    masterArtisanName: mentor ? partyName(mentor) : "—",
    masterArtisanId: mentor ? partyId(mentor) : undefined,
    progressPercent,
    currentMonth,
    totalMonths,
    enrolledDate: formatDate(item.enrolledAt || item.createdAt),
    status: normalizeActiveTalentStatus(item.status),
    location: item.location || partyLocation(talent) || program?.location || "—",
    attendancePercent: toNumber(item.attendancePercent ?? item.attendance, 0),
    milestonesCompleted: item.milestonesCompleted,
    milestonesTotal: item.milestonesTotal,
  };
}

export function mapBackendMasterArtisanToAdminMasterArtisan(
  item: BackendTrainingMasterArtisanItem
): AdminMasterArtisan {
  const user = item.user || item.artisan || null;

  return {
    id: item.id,
    name: item.name || item.fullName || (user ? partyName(user) : "Unknown"),
    userId: item.userId || (user ? partyId(user) : ""),
    avatarUrl: user?.avatarUrl,
    trade: resolveTradeName(item.trade, item.tradeName),
    tradeId: resolveTradeId(item.trade, item.tradeId),
    location: item.location || partyLocation(user) || "—",
    rating: toNumber(item.rating, 0),
    ratingCount: item.ratingCount ?? item.reviewsCount ?? 0,
    completedJobsCount: item.completedJobsCount ?? item.completedJobs ?? item.jobsTotal ?? 0,
    verifiedApprenticesCount: item.verifiedApprenticesCount ?? item.verifiedApprentices ?? 0,
    activeApprenticesCount: item.activeApprenticesCount ?? item.activeApprentices ?? 0,
    activeProgrammesCount: item.activeProgrammesCount ?? item.programmesCount ?? item.programmes ?? 0,
    totalRevenueKobo: toKobo(
      item.trainingFeesTotalKobo ?? item.trainingFeeTotalKobo ?? item.totalRevenueKobo
    ),
    status: normalizeArtisanStatus(item.status),
  };
}

export function mapBackendProgramToAdminApprenticeshipProgramme(
  item: BackendTrainingProgramItem
): AdminApprenticeshipProgramme {
  const mentor = item.masterArtisan || item.mentor || item.artisan || null;
  const capacity = toNumber(item.capacity, 0);
  const enrolledCount = toNumber(item.acceptedCount ?? item.enrolledCount, 0);
  const openSlots = item.openSlots ?? Math.max(capacity - enrolledCount, 0);
  const durationMonths = toNumber(item.durationMonths ?? item.duration, 0);

  return {
    id: item.id,
    title: item.title || item.name || "—",
    cohort: item.cohort || item.cohortName || "—",
    trade: resolveTradeName(item.trade, item.tradeName),
    tradeId: resolveTradeId(item.trade, item.tradeId),
    masterArtisanName: mentor ? partyName(mentor) : "—",
    masterArtisanId: mentor ? partyId(mentor) : undefined,
    duration: durationMonths ? `${durationMonths} months` : "—",
    durationMonths,
    capacity,
    enrolledCount,
    openSlots,
    feeKobo: toKobo(item.feeKobo ?? item.fee),
    location: item.location || "—",
    status: normalizeProgramStatus(item.status),
    startDate: formatDate(item.startDate || item.startedAt),
    admissionsPaused: item.admissionsPaused,
    escrowPoolKobo: item.escrowPoolKobo !== undefined ? toKobo(item.escrowPoolKobo) : undefined,
  };
}

export function mapBackendPaymentToAdminApprenticeshipPayment(
  item: BackendTrainingPaymentItem
): AdminApprenticeshipPayment {
  const talent = item.talent || item.apprentice || null;
  const program = resolveProgram(item);
  const mentor = item.mentor || item.masterArtisan || null;
  const totalFeeKobo = toKobo(item.totalFeeKobo ?? item.tuitionKobo ?? item.totalKobo);
  const paidAmountKobo = toKobo(item.paidAmountKobo ?? item.paidKobo);
  const outstandingAmountKobo = toKobo(
    item.outstandingAmountKobo ?? item.outstandingKobo ?? Math.max(totalFeeKobo - paidAmountKobo, 0)
  );
  const slot =
    item.slot ||
    (item.slotNumber && item.capacity ? `Slot ${item.slotNumber}/${item.capacity}` : "—");
  const deadline = item.nextDueAt || item.reservationDeadline;

  return {
    id: item.id,
    talentName: partyName(talent),
    talentId: partyId(talent),
    programme: composeProgrammeLabel(program),
    programmeId: program?.id,
    masterArtisanName: mentor ? partyName(mentor) : "—",
    slot,
    totalFeeKobo,
    paidAmountKobo,
    outstandingAmountKobo,
    heldInEscrowKobo: toKobo(item.escrowKobo ?? item.heldEscrowKobo),
    releasedKobo: toKobo(item.releasedKobo ?? item.milestoneReleasesKobo),
    refundedKobo: toKobo(item.refundedKobo ?? item.refundAmountKobo),
    nextDue: deadline ? formatDate(deadline) : "—",
    status: normalizePaymentStatus(item.status),
    lastPaidDate: item.lastPaidAt ? formatDate(item.lastPaidAt) : undefined,
  };
}

export function mapBackendRefundToAdminTrainingRefund(
  item: BackendTrainingRefundItem
): AdminTrainingRefund {
  const talent = item.talent || item.apprentice || null;
  const program = resolveProgram(item);

  return {
    id: item.id,
    talentName: partyName(talent),
    talentId: partyId(talent) || undefined,
    programme: composeProgrammeLabel(program),
    amountKobo: toKobo(item.amountKobo ?? item.refundAmountKobo),
    reason: item.reason,
    status: item.status || "PENDING",
    requestedAt: item.requestedAt ? formatDateTime(item.requestedAt) : undefined,
    decidedAt: item.decidedAt ? formatDateTime(item.decidedAt) : undefined,
  };
}

// ============================================================================
// 1. Applications
// ============================================================================

/**
 * GET /api/v1/admin/training/applications
 */
export async function getAdminTrainingApplicationsApi(
  params?: GetAdminTrainingApplicationsParams
): Promise<{ items: BackendTrainingApplicationItem[]; totalCount: number; nextCursor: string | null }> {
  const queryParams: Record<string, string | number> = {};
  if (params?.q) queryParams.q = params.q.trim();
  if (params?.tradeId && params.tradeId !== "ALL") queryParams.tradeId = params.tradeId;
  if (params?.status && params.status !== "ALL") queryParams.status = params.status;
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<
    BackendTrainingApplicationsListResponse | BackendTrainingApplicationItem[]
  >("/admin/training/applications", { params: queryParams });

  return normalizeList(res);
}

/**
 * GET /api/v1/admin/training/applications/{applicationId}
 */
export async function getAdminTrainingApplicationDetailApi(
  applicationId: string
): Promise<BackendTrainingApplicationItem> {
  return apiClient.get<BackendTrainingApplicationItem>(
    `/admin/training/applications/${encodeURIComponent(applicationId)}`
  );
}

/**
 * PATCH /api/v1/admin/training/applications/{applicationId}/review
 */
export async function reviewAdminTrainingApplicationApi(
  applicationId: string,
  payload: ReviewAdminTrainingApplicationPayload
): Promise<BackendTrainingApplicationItem> {
  return apiClient.patch<BackendTrainingApplicationItem, ReviewAdminTrainingApplicationPayload>(
    `/admin/training/applications/${encodeURIComponent(applicationId)}/review`,
    payload
  );
}

/**
 * POST /api/v1/admin/training/applications/{applicationId}/notes
 */
export async function addAdminTrainingApplicationNoteApi(
  applicationId: string,
  note: string
): Promise<{ id?: string; note?: string; createdAt?: string }> {
  return apiClient.post<{ id?: string; note?: string; createdAt?: string }, { note: string }>(
    `/admin/training/applications/${encodeURIComponent(applicationId)}/notes`,
    { note }
  );
}

// ============================================================================
// 2. Active talents, master artisans & cohorts
// ============================================================================

/**
 * GET /api/v1/admin/training/active-talents
 */
export async function getAdminActiveTalentsApi(
  params?: GetAdminTrainingListParams
): Promise<{ items: BackendTrainingActiveTalentItem[]; totalCount: number; nextCursor: string | null }> {
  const queryParams: Record<string, string | number> = {};
  if (params?.q) queryParams.q = params.q.trim();
  if (params?.tradeId && params.tradeId !== "ALL") queryParams.tradeId = params.tradeId;
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<
    BackendTrainingActiveTalentsListResponse | BackendTrainingActiveTalentItem[]
  >("/admin/training/active-talents", { params: queryParams });

  return normalizeList(res);
}

/**
 * GET /api/v1/admin/training/master-artisans
 */
export async function getAdminMasterArtisansApi(
  params?: GetAdminTrainingListParams
): Promise<{ items: BackendTrainingMasterArtisanItem[]; totalCount: number; nextCursor: string | null }> {
  const queryParams: Record<string, string | number> = {};
  if (params?.q) queryParams.q = params.q.trim();
  if (params?.tradeId && params.tradeId !== "ALL") queryParams.tradeId = params.tradeId;
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<
    BackendTrainingMasterArtisansListResponse | BackendTrainingMasterArtisanItem[]
  >("/admin/training/master-artisans", { params: queryParams });

  return normalizeList(res);
}

/**
 * GET /api/v1/admin/training/programs
 */
export async function getAdminTrainingProgramsApi(
  params?: GetAdminTrainingProgramsParams
): Promise<{ items: BackendTrainingProgramItem[]; totalCount: number; nextCursor: string | null }> {
  const queryParams: Record<string, string | number> = {};
  if (params?.q) queryParams.q = params.q.trim();
  if (params?.tradeId && params.tradeId !== "ALL") queryParams.tradeId = params.tradeId;
  if (params?.status && params.status !== "ALL") queryParams.status = params.status;
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<
    BackendTrainingProgramsListResponse | BackendTrainingProgramItem[]
  >("/admin/training/programs", { params: queryParams });

  return normalizeList(res);
}

/**
 * GET /api/v1/admin/training/programs/{programId}
 */
export async function getAdminTrainingProgramDetailApi(
  programId: string
): Promise<BackendTrainingProgramItem> {
  return apiClient.get<BackendTrainingProgramItem>(
    `/admin/training/programs/${encodeURIComponent(programId)}`
  );
}

/**
 * PATCH /api/v1/admin/training/programs/{programId}/controls
 */
export async function updateAdminTrainingProgramControlsApi(
  programId: string,
  payload: UpdateAdminTrainingProgramControlsPayload
): Promise<BackendTrainingProgramItem> {
  return apiClient.patch<
    BackendTrainingProgramItem,
    UpdateAdminTrainingProgramControlsPayload
  >(`/admin/training/programs/${encodeURIComponent(programId)}/controls`, payload);
}

// ============================================================================
// 3. Apprenticeship payments & refunds
// ============================================================================

/**
 * GET /api/v1/admin/training/payments
 */
export async function getAdminTrainingPaymentsApi(
  params?: GetAdminTrainingPaymentsParams
): Promise<{
  items: BackendTrainingPaymentItem[];
  totalCount: number;
  nextCursor: string | null;
  summary?: AdminApprenticeshipPaymentSummary;
}> {
  const queryParams: Record<string, string | number> = {};
  if (params?.q) queryParams.q = params.q.trim();
  if (params?.status && params.status !== "ALL") queryParams.status = params.status;
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<
    BackendTrainingPaymentsListResponse | BackendTrainingPaymentItem[]
  >("/admin/training/payments", { params: queryParams });

  const normalized = normalizeList(res);
  const rawSummary = Array.isArray(res) ? undefined : res.summary;
  const summary = rawSummary
    ? {
        totalFeesPaidKobo: toKobo(rawSummary.totalFeesPaidKobo ?? rawSummary.totalPaidKobo),
        escrowKobo: toKobo(rawSummary.escrowKobo ?? rawSummary.escrowHeldKobo),
        releasedKobo: toKobo(rawSummary.releasedKobo ?? rawSummary.totalReleasedKobo),
        overdueCount: rawSummary.overdueCount ?? 0,
      }
    : undefined;

  return { ...normalized, summary };
}

/**
 * GET /api/v1/admin/training/refunds
 */
export async function getAdminTrainingRefundsApi(
  params?: GetAdminTrainingRefundsParams
): Promise<{ items: BackendTrainingRefundItem[]; totalCount: number; nextCursor: string | null }> {
  const queryParams: Record<string, string | number> = {};
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<
    BackendTrainingRefundsListResponse | BackendTrainingRefundItem[]
  >("/admin/training/refunds", { params: queryParams });

  return normalizeList(res);
}

/**
 * POST /api/v1/admin/training/refunds/{requestId}/decision
 */
export async function decideAdminTrainingRefundApi(
  requestId: string,
  payload: DecideAdminTrainingRefundPayload
): Promise<BackendTrainingRefundItem> {
  return apiClient.post<BackendTrainingRefundItem, DecideAdminTrainingRefundPayload>(
    `/admin/training/refunds/${encodeURIComponent(requestId)}/decision`,
    payload
  );
}
