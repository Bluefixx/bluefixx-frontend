import { apiClient } from "./client";
import { AdminReview, ReviewReportStatus } from "@/features/admin/types";

// ============================================================================
// Backend Contracts (Admin Reviews & Ratings API contract)
// Prefix: /api/v1 · Admin access token + admin role required.
// ============================================================================

/** Query filter accepted by GET /admin/reviews?reportStatus= */
export type BackendReviewReportStatusFilter =
  | "ALL"
  | "REPORTED"
  | "UNDER_REVIEW"
  | "CLEAN"
  | "HIDDEN";

/** Moderation verdicts accepted by PATCH /admin/reviews/{reviewId}/moderation */
export type BackendReviewModerationVerdict =
  | "KEEP_CLEAN"
  | "HIDE"
  | "UNDER_REVIEW"
  | "STRIKE_REVIEWER";

/** GET /admin/reviews/stats */
export interface BackendAdminReviewStats {
  reported: number;
  underReview: number;
  total: number;
}

export interface BackendReviewParty {
  id: string;
  name?: string;
  fullName?: string;
  code?: string;
  avatarUrl?: string;
  role?: string;
}

export interface BackendReviewReport {
  id?: string;
  reason: string;
  createdAt?: string;
  /** OPEN reports are the ones that keep a review in the moderation queue. */
  status?: string;
  reporterId?: string;
  reporterName?: string;
}

export interface BackendAdminReviewItem {
  id: string;
  rating: number;
  text?: string;
  reviewText?: string;
  createdAt: string;
  reviewer?: BackendReviewParty | null;
  reviewed?: BackendReviewParty | null;
  reviewedUser?: BackendReviewParty | null;
  worker?: BackendReviewParty | null;
  trade?: string;
  job?: {
    id: string;
    title?: string;
    trade?: string;
    bookingId?: string;
  } | null;
  booking?: {
    id: string;
    jobPostId?: string;
    title?: string;
  } | null;
  dispute?: {
    id: string;
    reference?: string;
    code?: string;
    status?: string;
  } | null;
  reports?: BackendReviewReport[];
  reportReasons?: string[];
  moderationState?: string;
  status?: string;
  flagReason?: string;
  moderationNotes?: string;
  isSuspiciousVelocity?: boolean;
  velocityFlag?: boolean;
  linkedDisputeId?: string;
  linkedSafetyIncidentId?: string;
}

export interface BackendAdminReviewsListResponse {
  items: BackendAdminReviewItem[];
  totalCount: number;
  nextCursor: string | null;
  reportedCount?: number;
  underReviewCount?: number;
}

export interface BackendAdminReviewDetailResponse extends BackendAdminReviewItem {
  previousModerator?: {
    id?: string;
    name?: string;
    fullName?: string;
    verdict?: string;
    reason?: string;
    at?: string;
  } | null;
  moderationHistory?: Array<{
    id?: string;
    verdict?: string;
    reason?: string;
    moderator?: string;
    createdAt?: string;
  }>;
}

export interface GetAdminReviewsQueryParams {
  q?: string;
  reportStatus?: BackendReviewReportStatusFilter;
  tradeId?: string;
  rating?: number;
  limit?: number; // 1-100
  cursor?: string; // last item UUID
}

export interface ModerateAdminReviewPayload {
  verdict: BackendReviewModerationVerdict;
  reason: string;
}

export interface ModerateAdminReviewResponse {
  success?: boolean;
  status?: string;
  message?: string;
}

// ============================================================================
// Data Adapter: Backend Review -> Frontend AdminReview
// ============================================================================

function normalizeReportStatus(raw?: string): ReviewReportStatus {
  const value = (raw || "").toUpperCase().replace(/[\s-]+/g, "_");
  if (value === "REPORTED") return "Reported";
  if (value === "UNDER_REVIEW") return "Under Review";
  if (value === "HIDDEN") return "Hidden";
  return "Clean";
}

function normalizeReviewerRole(
  party: BackendReviewParty | null | undefined
): AdminReview["reviewerRole"] {
  const role = (party?.role || "").toUpperCase();
  if (role === "WORKER" || role === "ARTISAN") return "Worker";
  if (role === "CUSTOMER") return "Customer";
  if (role === "ANONYMOUS" || role === "GUEST") return "Anonymous";
  // Fall back to Anonymous when the backend withholds reviewer identity.
  if (!party || (!party.id && !party.fullName && !party.name)) return "Anonymous";
  return "Customer";
}

function normalizeReviewedRole(
  party: BackendReviewParty | null | undefined
): AdminReview["reviewedUserRole"] {
  const role = (party?.role || "").toUpperCase();
  if (role === "TALENT" || role === "LEARNER") return "Talent";
  if (role === "CUSTOMER") return "Customer";
  return "Worker";
}

export function mapBackendReviewToAdminReview(item: BackendAdminReviewItem): AdminReview {
  const reviewer = item.reviewer || null;
  const reviewed = item.reviewed || item.reviewedUser || item.worker || null;

  const openReportReasons = (item.reports || [])
    .filter((r) => !r.status || r.status.toUpperCase() === "OPEN")
    .map((r) => r.reason)
    .filter(Boolean);
  const reportReasons =
    openReportReasons.length > 0 ? openReportReasons : item.reportReasons || [];

  const dateFormatted = item.createdAt
    ? new Date(item.createdAt).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Recently";

  const raw = item as any;
  const tradeStr =
    typeof raw.trade === "object" && raw.trade !== null
      ? raw.trade.name || "General Trade"
      : raw.trade || item.job?.trade || "General Trade";

  return {
    id: item.id,
    stars: raw.stars ?? item.rating ?? 0,
    reviewText: item.text || item.reviewText || "(No review text provided)",
    subAnnotation: item.flagReason || reportReasons[0],
    patternTag:
      item.isSuspiciousVelocity || item.velocityFlag ? "Suspicious pattern" : undefined,
    reviewerName: reviewer?.fullName || reviewer?.name || "Anonymous",
    reviewerRole: normalizeReviewerRole(reviewer),
    reviewerId: reviewer?.id || "",
    reviewerAvatarUrl: reviewer?.avatarUrl,
    reviewedUserName: reviewed?.fullName || reviewed?.name || "Worker",
    reviewedUserId: reviewed?.id || "",
    reviewedUserRole: normalizeReviewedRole(reviewed),
    reviewedUserAvatarUrl: reviewed?.avatarUrl,
    jobId: item.job?.id || item.booking?.id || item.booking?.jobPostId || "—",
    jobTitle: item.job?.title || item.booking?.title,
    trade: tradeStr,
    date: dateFormatted,
    reportStatus: normalizeReportStatus(
      raw.reportStatus || raw.moderationStatus || item.moderationState || item.status
    ),
    flagReason: item.flagReason || reportReasons.join(" · ") || undefined,
    moderationNotes: raw.moderationNote || item.moderationNotes,
    isSuspiciousVelocity: Boolean(item.isSuspiciousVelocity || item.velocityFlag),
    linkedDisputeId: raw.activeDispute?.id || item.linkedDisputeId || item.dispute?.id || undefined,
    linkedSafetyIncidentId: item.linkedSafetyIncidentId || undefined,
  };
}

// ============================================================================
// API Client Functions
// ============================================================================

/**
 * 1. Review queue KPIs
 * GET /api/v1/admin/reviews/stats
 */
export async function getAdminReviewsStatsApi(): Promise<BackendAdminReviewStats> {
  return apiClient.get<BackendAdminReviewStats>("/admin/reviews/stats");
}

/**
 * 2. Search and filter reviews
 * GET /api/v1/admin/reviews?q=&reportStatus=&tradeId=&rating=&limit=&cursor=
 */
export async function getAdminReviewsApi(
  params?: GetAdminReviewsQueryParams
): Promise<BackendAdminReviewsListResponse> {
  const queryParams: Record<string, string | number> = {};
  if (params?.q) queryParams.q = params.q.trim();
  if (params?.reportStatus && params.reportStatus !== "ALL") {
    queryParams.reportStatus = params.reportStatus;
  }
  if (params?.tradeId) queryParams.tradeId = params.tradeId;
  if (typeof params?.rating === "number") queryParams.rating = params.rating;
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<
    BackendAdminReviewsListResponse | BackendAdminReviewItem[]
  >("/admin/reviews", { params: queryParams });

  if (Array.isArray(res)) {
    return { items: res, totalCount: res.length, nextCursor: null };
  }

  return {
    items: res.items || [],
    totalCount: res.totalCount ?? res.items?.length ?? 0,
    nextCursor: res.nextCursor || null,
    reportedCount: res.reportedCount,
    underReviewCount: res.underReviewCount,
  };
}

/**
 * 3. Review detail with parties, linked booking/job, reports & prior moderator
 * GET /api/v1/admin/reviews/{reviewId}
 */
export async function getAdminReviewDetailApi(
  reviewId: string
): Promise<BackendAdminReviewDetailResponse> {
  return apiClient.get<BackendAdminReviewDetailResponse>(
    `/admin/reviews/${encodeURIComponent(reviewId)}`
  );
}

/**
 * 4. Export reviews (with active report reasons) as CSV
 * GET /api/v1/admin/reviews/export
 */
export async function exportAdminReviewsCsvApi(): Promise<Blob> {
  return apiClient.get<Blob>("/admin/reviews/export", {
    responseType: "blob",
  });
}

/**
 * 5. Moderate a review
 * PATCH /api/v1/admin/reviews/{reviewId}/moderation
 */
export async function moderateAdminReviewApi(
  reviewId: string,
  payload: ModerateAdminReviewPayload
): Promise<ModerateAdminReviewResponse> {
  return apiClient.patch<ModerateAdminReviewResponse>(
    `/admin/reviews/${encodeURIComponent(reviewId)}/moderation`,
    payload
  );
}

/**
 * 6. Report a review (user-facing route)
 * POST /api/v1/reviews/{reviewId}/report
 */
export async function reportReviewApi(
  reviewId: string,
  reason: string
): Promise<{ success?: boolean; message?: string }> {
  return apiClient.post<{ success?: boolean; message?: string }>(
    `/reviews/${encodeURIComponent(reviewId)}/report`,
    { reason }
  );
}
