import { apiClient } from "./client";
import { AdminReferralItem, ReferralFraudRules } from "@/features/admin/types";

// ============================================================================
// Backend Contracts (Admin Referrals API Contract)
// Prefix: /api/v1 · Requires an admin bearer token with FINANCE scope
// (or legacy full-admin access). Errors use { "error": { code, message } }.
// ============================================================================

export type BackendReferralStatus = "Converted" | "Pending" | "Suspended";
export type BackendReferralPayoutStatus = "Paid" | "Pending" | "Withheld";
export type BackendReferralDecisionAction = "approve" | "reject" | "hold";

export interface BackendReferralItem {
  id: string;
  referrerName?: string | null;
  referrerRole?: string | null;
  referredName?: string | null;
  referredRole?: string | null;
  date?: string | null;
  createdAt?: string | null;
  status?: string | null;
  rewardKobo?: number | string | null;
  payoutStatus?: string | null;
  relatedActivity?: string | null;
  qualifyingActivity?: string | null;
  trade?: string | null;
  tierBadge?: string | null;
  deviceFingerprint?: string | null;
  ipAddress?: string | null;
  investigationReason?: string | null;
  fraudSignals?: string[] | null;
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

export type BackendReferralListResponse = BackendListEnvelope<BackendReferralItem>;

export interface BackendReferralSummary {
  total?: number;
  totalCount?: number;
  pending?: number;
  pendingCount?: number;
  paid?: number;
  paidCount?: number;
  held?: number;
  heldCount?: number;
  paidInviterRewardsKobo?: number | string;
  totalPaidKobo?: number | string;
}

export interface AdminReferralSummary {
  total: number;
  pending: number;
  paid: number;
  held: number;
  paidInviterRewardsKobo: number;
}

export interface GetAdminReferralsParams {
  q?: string;
  status?: "ALL" | BackendReferralStatus;
  payoutStatus?: "ALL" | BackendReferralPayoutStatus;
  limit?: number;
  cursor?: string;
}

export interface ReferralDecisionPayload {
  action: BackendReferralDecisionAction;
  reason: string;
  pin?: string;
}

export interface BatchReferralDecisionPayload {
  referralIds: string[];
  action: BackendReferralDecisionAction;
  reason: string;
  pin?: string;
}

export interface BackendReferralPolicy {
  enabled: boolean;
  inviterReward: number;
  inviteeReward: number;
  expiryDays: number;
}

export interface UpdateReferralPolicyPayload {
  enabled?: boolean;
  inviterReward?: number;
  inviteeReward?: number;
  expiryDays?: number;
}

// ============================================================================
// Helpers
// ============================================================================

function toKobo(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const num = typeof value === "string" ? parseFloat(value) : value;
  return isNaN(num) ? 0 : num;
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

function normalizeRole(raw?: string | null): AdminReferralItem["referrerRole"] {
  const v = (raw || "").toUpperCase();
  if (v.includes("ARTISAN") || v.includes("WORKER")) return "Worker";
  if (v.includes("TALENT")) return "Talent";
  return "Customer";
}

function normalizeStatus(raw?: string | null): AdminReferralItem["conversionStatus"] {
  const v = (raw || "").toLowerCase();
  if (v === "converted") return "Converted";
  if (v === "suspended") return "Suspended";
  return "Pending";
}

function normalizePayoutStatus(raw?: string | null): AdminReferralItem["payoutStatus"] {
  const v = (raw || "").toLowerCase();
  if (v === "paid") return "Paid";
  if (v === "withheld") return "Withheld";
  return "Pending";
}

function normalizeList(
  res: BackendReferralListResponse | BackendReferralItem[]
): { items: BackendReferralItem[]; totalCount: number; nextCursor: string | null } {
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

// ============================================================================
// Data Mapper: Backend Referral -> Frontend AdminReferralItem
// ============================================================================

export function mapBackendReferralToAdminReferral(item: BackendReferralItem): AdminReferralItem {
  const signals = item.fraudSignals?.filter(Boolean) ?? [];
  const fraudFlagReason =
    item.investigationReason ?? (signals.length > 0 ? signals.join("; ") : undefined);

  return {
    id: item.id,
    referrerName: item.referrerName || "—",
    referrerRole: normalizeRole(item.referrerRole),
    referredName: item.referredName || "—",
    referredRole: normalizeRole(item.referredRole),
    date: formatDate(item.date || item.createdAt),
    conversionStatus: normalizeStatus((item as any).conversionStatus || item.status),
    rewardKobo: toKobo(item.rewardKobo),
    payoutStatus: normalizePayoutStatus(item.payoutStatus),
    relatedActivity: item.qualifyingActivity || item.relatedActivity || "—",
    trade: item.trade ?? undefined,
    tierBadge: item.tierBadge ?? undefined,
    deviceFingerprint: item.deviceFingerprint ?? undefined,
    ipAddress: item.ipAddress ?? undefined,
    fraudFlagReason: (item as any).fraudFlagReason || fraudFlagReason,
  };
}

// ============================================================================
// API Client Functions
// ============================================================================

/** GET /api/v1/admin/referrals/summary */
export async function getAdminReferralSummaryApi(): Promise<AdminReferralSummary> {
  const res = await apiClient.get<BackendReferralSummary>("/admin/referrals/summary");
  return {
    total: res.total ?? res.totalCount ?? 0,
    pending: res.pending ?? res.pendingCount ?? 0,
    paid: res.paid ?? res.paidCount ?? 0,
    held: res.held ?? res.heldCount ?? 0,
    paidInviterRewardsKobo: toKobo(
      (res as any).paidRewardKobo ?? res.paidInviterRewardsKobo ?? res.totalPaidKobo
    ),
  };
}

/** GET /api/v1/admin/referrals?q=&status=&payoutStatus=&limit=&cursor= */
export async function getAdminReferralsApi(
  params?: GetAdminReferralsParams
): Promise<{ items: BackendReferralItem[]; totalCount: number; nextCursor: string | null }> {
  const queryParams: Record<string, string | number> = {};
  if (params?.q) queryParams.q = params.q.trim();
  if (params?.status && params.status !== "ALL") queryParams.status = params.status;
  if (params?.payoutStatus && params.payoutStatus !== "ALL") {
    queryParams.payoutStatus = params.payoutStatus;
  }
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<BackendReferralListResponse | BackendReferralItem[]>(
    "/admin/referrals",
    { params: queryParams }
  );

  return normalizeList(res);
}

/** POST /api/v1/admin/referrals/{id}/decision */
export async function decideAdminReferralApi(
  id: string,
  payload: ReferralDecisionPayload
): Promise<unknown> {
  return apiClient.post<unknown, ReferralDecisionPayload>(
    `/admin/referrals/${encodeURIComponent(id)}/decision`,
    payload
  );
}

/** POST /api/v1/admin/referrals/{id}/release-hold */
export async function releaseAdminReferralHoldApi(
  id: string,
  reason: string
): Promise<unknown> {
  return apiClient.post<unknown, { reason: string }>(
    `/admin/referrals/${encodeURIComponent(id)}/release-hold`,
    { reason }
  );
}

/** POST /api/v1/admin/referrals/batch-decision */
export async function batchDecideAdminReferralsApi(
  payload: BatchReferralDecisionPayload
): Promise<unknown> {
  return apiClient.post<unknown, BatchReferralDecisionPayload>(
    "/admin/referrals/batch-decision",
    payload
  );
}

/** GET /api/v1/admin/referral-policy */
export async function getAdminReferralPolicyApi(): Promise<BackendReferralPolicy> {
  return apiClient.get<BackendReferralPolicy>("/admin/referral-policy");
}

/** PATCH /api/v1/admin/referral-policy */
export async function updateAdminReferralPolicyApi(
  payload: UpdateReferralPolicyPayload
): Promise<BackendReferralPolicy> {
  return apiClient.patch<BackendReferralPolicy, UpdateReferralPolicyPayload>(
    "/admin/referral-policy",
    payload
  );
}

/** GET /api/v1/admin/referral-controls */
export async function getAdminReferralControlsApi(): Promise<ReferralFraudRules> {
  return apiClient.get<ReferralFraudRules>("/admin/referral-controls");
}

/** PATCH /api/v1/admin/referral-controls */
export async function updateAdminReferralControlsApi(
  payload: ReferralFraudRules
): Promise<ReferralFraudRules> {
  return apiClient.patch<ReferralFraudRules, ReferralFraudRules>(
    "/admin/referral-controls",
    payload
  );
}
