import { apiClient } from "./client";
import {
  AdminTransaction,
  AdminWithdrawal,
  AdminRefund,
  WalletLedgerEntry,
  CommissionTierConfig,
  JobPaymentStatus,
  FinancePaymentMethod,
} from "@/features/admin/types";

// ============================================================================
// Backend Contracts (Admin Finance API Contract)
// ============================================================================

export interface BackendFinanceOverviewResponse {
  grossVolumeKobo: string | number;
  platformFeeKobo: string | number;
  workerEarningsKobo: string | number;
  pendingEscrowKobo: string | number;
  disputedCount: number;
  failedPaymentsCount: number;
  walletLiquidityKobo: string | number;
  walletReservedKobo: string | number;
  trend?: Array<{
    date: string;
    grossKobo: string | number;
    feeKobo: string | number;
    count: number;
  }>;
  revenueByTrade?: Array<{
    trade: string;
    tradeId?: string;
    grossKobo: string | number;
    feeKobo: string | number;
    jobCount: number;
  }>;
  commissionPolicy?: {
    standardBasisPoints: number;
    categoryOverrides?: Array<{ tradeId: string; tradeName?: string; basisPoints: number }>;
  };
}

export interface GetAdminTransactionsParams {
  q?: string;
  status?: "PENDING" | "SUCCEEDED" | "FAILED" | "REVERSED" | string;
  method?: "PAYSTACK" | "WALLET" | "ESCROWPAY" | string;
  from?: string; // ISO 8601
  to?: string;   // ISO 8601
  limit?: number;
  cursor?: string;
}

export interface BackendTransactionParty {
  id: string;
  name?: string;
  fullName?: string;
  code?: string;
  avatarUrl?: string;
  trade?: string;
}

export interface BackendTransactionItem {
  id: string;
  paymentId?: string;
  reference?: string;
  gatewayRef?: string;
  customer: BackendTransactionParty;
  worker?: BackendTransactionParty | null;
  job?: {
    id: string;
    title: string;
    trade: string;
    location?: string;
    deliveryStatus?: string;
  };
  grossKobo: string | number;
  feeKobo: string | number;
  workerShareKobo?: string | number;
  method: "PAYSTACK" | "WALLET" | string;
  status: "PENDING" | "SUCCEEDED" | "FAILED" | "REVERSED" | string;
  escrowStatus?: string;
  disputeState?: string;
  releaseState?: string;
  createdAt: string;
  timeline?: {
    paymentInitiated?: string;
    fundsHeldInEscrow?: string;
    jobCompleted?: string;
    payoutReleased?: string;
    refundIssued?: string;
  };
  refunds?: Array<{
    id: string;
    amountKobo: string | number;
    reason?: string;
    createdAt: string;
    status: string;
    adminName?: string;
  }>;
  ledgerEntries?: Array<{
    id: string;
    action: string;
    actor: string;
    createdAt: string;
  }>;
  flags?: string[];
}

export interface BackendTransactionsListResponse {
  items: BackendTransactionItem[];
  totalCount: number;
  nextCursor: string | null;
}

export interface BackendWithdrawalItem {
  id: string;
  worker: {
    id: string;
    name?: string;
    fullName?: string;
    code?: string;
    avatarUrl?: string;
    trade?: string;
  };
  amountKobo: string | number;
  status: "PENDING" | "APPROVED" | "FLAGGED" | "IN_REVIEW" | "COMPLETED" | "REJECTED" | string;
  requestedAt: string;
  bankDetails?: {
    bankName: string;
    accountNumberMasked?: string;
    accountNumber?: string;
    accountName: string;
    nameMatchStatus?: "MATCH" | "PARTIAL" | "MISMATCH";
  };
  assignedAdmin?: {
    id: string;
    name?: string;
    fullName?: string;
  } | string | null;
  riskNote?: string;
  auditHistory?: Array<{
    id: string;
    action: string;
    actor: string;
    createdAt: string;
  }>;
}

export interface BackendWithdrawalsListResponse {
  items: BackendWithdrawalItem[];
  totalCount: number;
  nextCursor: string | null;
}

export interface BackendWithdrawalPolicy {
  enabled: boolean;
  minimumKobo: number;
  maximumKobo: number;
  dailyMaximumKobo: number;
  flatFeeKobo: number;
}

export interface BackendRefundItem {
  id: string;
  paymentId?: string;
  transactionId?: string;
  amountKobo: string | number;
  reason?: string;
  status: "Processed" | "Pending" | "Rejected" | "SUCCEEDED" | "FAILED" | string;
  createdAt: string;
  assignedAdmin?: {
    id: string;
    name?: string;
    fullName?: string;
  } | string | null;
  customer?: {
    id: string;
    name?: string;
    fullName?: string;
    code?: string;
  };
  worker?: {
    id: string;
    name?: string;
    fullName?: string;
    code?: string;
  };
  job?: {
    id: string;
    title: string;
  };
}

export interface BackendRefundsListResponse {
  items: BackendRefundItem[];
  totalCount: number;
  nextCursor: string | null;
}

export interface BackendWalletActivityItem {
  id: string;
  account: string;
  accountName?: string;
  accountCode?: string;
  accountRole?: string;
  reference: string;
  amountKobo: string | number;
  type?: string;
  channel?: string;
  status?: string;
  createdAt: string;
}

export interface BackendWalletActivityResponse {
  items: BackendWalletActivityItem[];
  totalCount: number;
  nextCursor: string | null;
  summary?: {
    walletAvailableKobo?: string | number;
    walletReservedKobo?: string | number;
    escrowHeldKobo?: string | number;
    // Legacy field names kept for compatibility
    walletLiquidityKobo?: string | number;
  };
}

export interface BackendCommissionPolicy {
  standardBasisPoints: number;
  categoryOverrides: Array<{
    tradeId: string;
    tradeName?: string;
    basisPoints: number;
  }>;
  activeTrades?: Array<{
    id: string;
    name: string;
  }>;
  withdrawalPolicy?: {
    enabled: boolean;
    minimum: number;
    maximum: number;
    dailyMaximum: number;
    flatFee: number;
  };
}

// ============================================================================
// Data Adapters
// ============================================================================

export function mapBackendTransactionToAdminTransaction(item: BackendTransactionItem): AdminTransaction {
  const rawItem = item as any;
  const grossKobo = typeof item.grossKobo === "string" ? parseInt(item.grossKobo, 10) : (item.grossKobo || 0);
  const rawFee = rawItem.platformFeeKobo ?? item.feeKobo ?? 0;
  const feeKobo = typeof rawFee === "string" ? parseInt(rawFee, 10) : rawFee;
  const rawWorker = rawItem.workerEarningsKobo ?? item.workerShareKobo;
  const workerKobo = rawWorker != null
    ? (typeof rawWorker === "string" ? parseInt(rawWorker, 10) : rawWorker)
    : grossKobo - feeKobo;

  // Map Payment status
  let status: JobPaymentStatus = "IN_ESCROW";
  const rawStatus = (item.status || "").toUpperCase();
  if (rawStatus === "SUCCEEDED" || rawStatus === "COMPLETED" || rawStatus === "RELEASED") {
    status = "RELEASED";
  } else if (rawStatus === "PENDING" || rawStatus === "HOLDING") {
    status = "IN_ESCROW";
  } else if (rawStatus === "FAILED") {
    status = "FAILED";
  } else if (rawStatus === "REVERSED" || rawStatus === "REFUNDED") {
    status = "REFUNDED";
  } else if (item.disputeState === "OPEN" || rawStatus === "DISPUTED") {
    status = "DISPUTED";
  }

  // Method string
  let method: FinancePaymentMethod = "Card — Paystack";
  const rawMethod = (item.method || "").toUpperCase();
  if (rawMethod.includes("WALLET")) {
    method = "Wallet balance";
  } else if (rawMethod.includes("BANK") || rawMethod.includes("TRANSFER")) {
    method = "Bank transfer";
  }

  const custName = item.customer?.fullName || item.customer?.name || "Customer";
  const custCode = item.customer?.code || `C-${(item.customer?.id || "0000").slice(0, 5).toUpperCase()}`;

  const workerName = item.worker?.fullName || item.worker?.name || "Unassigned Worker";
  const workerCode = item.worker?.code || `W-${(item.worker?.id || "0000").slice(0, 5).toUpperCase()}`;

  const formattedDate = item.createdAt
    ? new Date(item.createdAt).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Recently";

  const tradeName = (item as any).trade || item.worker?.trade || item.job?.trade || "General Trade";

  return {
    id: (item as any).transactionId || item.id || item.paymentId || "tx-001",
    customer: {
      id: item.customer?.id || "",
      code: custCode,
      name: custName,
      avatarUrl: item.customer?.avatarUrl,
    },
    worker: {
      id: item.worker?.id || "",
      code: workerCode,
      name: workerName,
      avatarUrl: item.worker?.avatarUrl,
      trade: tradeName,
    },
    job: {
      id: (item as any).bookingId || item.job?.id || item.id,
      title: item.job?.title || "Marketplace Job",
      trade: tradeName,
      location: item.job?.location || "Confirmed location",
      deliveryStatus: item.job?.deliveryStatus || "IN_PROGRESS",
    },
    grossAmount: Math.round(grossKobo / 100),
    platformFee: Math.round(feeKobo / 100),
    workerEarnings: Math.round(workerKobo / 100),
    method,
    status,
    date: formattedDate,
    gatewayRef: item.gatewayRef || item.reference || `pstk_${item.id.replace(/-/g, "").slice(0, 8)}`,
    timeline: {
      paymentInitiated: item.timeline?.paymentInitiated || formattedDate,
      fundsHeldInEscrow: item.timeline?.fundsHeldInEscrow || formattedDate,
      jobCompleted: item.timeline?.jobCompleted,
      payoutReleased: item.timeline?.payoutReleased,
      refundIssued: item.timeline?.refundIssued,
    },
    refundHistory: item.refunds
      ? item.refunds.map((r) => ({
          id: r.id,
          amount: Math.round((typeof r.amountKobo === "string" ? parseInt(r.amountKobo, 10) : r.amountKobo) / 100),
          reason: r.reason || "Administrative refund",
          date: r.createdAt ? new Date(r.createdAt).toLocaleDateString("en-GB") : formattedDate,
          admin: r.adminName || "Admin",
          status: r.status === "SUCCEEDED" || r.status === "Processed" ? "Processed" : "Pending",
        }))
      : undefined,
    auditHistory: item.ledgerEntries
      ? item.ledgerEntries.map((l) => ({
          id: l.id,
          action: l.action,
          actor: l.actor,
          date: l.createdAt ? new Date(l.createdAt).toLocaleString("en-GB") : formattedDate,
        }))
      : [
          {
            id: `aud-${item.id}`,
            action: `Transaction recorded via ${item.method}`,
            actor: "System Ledger",
            date: formattedDate,
          },
        ],
    flags: item.flags || [],
  };
}

export function mapBackendWithdrawalToAdminWithdrawal(item: BackendWithdrawalItem): AdminWithdrawal {
  const raw = item as any;
  const rawAmount = item.amountKobo ?? raw.amount ?? 0;
  const amountKobo = typeof rawAmount === "string" ? parseInt(rawAmount, 10) : rawAmount;
  const workerObj = item.worker || raw.userIdRecord;
  const bankObj = item.bankDetails || raw.bankIdRecord;

  let assignedAdminName = "Unassigned";
  if (item.assignedAdmin) {
    if (typeof item.assignedAdmin === "string") {
      assignedAdminName = item.assignedAdmin;
    } else if (typeof item.assignedAdmin === "object") {
      assignedAdminName = item.assignedAdmin.fullName || item.assignedAdmin.name || "Assigned Admin";
    }
  }

  // Backend statuses: REQUESTED | APPROVED | PROCESSING | SUCCESS | FAILED | REVERSED | REJECTED | CANCELLED | OTP
  const rawStatus = (item.status || "REQUESTED").toUpperCase();
  let status: AdminWithdrawal["status"] = "PENDING";
  if (rawStatus === "APPROVED") status = "APPROVED";
  else if (rawStatus === "FLAGGED") status = "FLAGGED";
  else if (rawStatus === "IN_REVIEW" || rawStatus === "PROCESSING" || rawStatus === "OTP") status = "IN_REVIEW";
  else if (rawStatus === "COMPLETED" || rawStatus === "SUCCESS") status = "COMPLETED";
  else if (
    rawStatus === "REJECTED" ||
    rawStatus === "FAILED" ||
    rawStatus === "REVERSED" ||
    rawStatus === "CANCELLED"
  ) {
    status = "REJECTED";
  }

  const rawDate = item.requestedAt || raw.createdAt;
  const requestedAtFormatted = rawDate
    ? new Date(rawDate).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Recently";

  const maskedAcct =
    bankObj?.accountNumberMasked ||
    bankObj?.accountNumber ||
    (bankObj?.last4 ? `•••• ${bankObj.last4}` : "—");

  return {
    id: item.id,
    worker: {
      id: workerObj?.id || raw.userId || "",
      code: workerObj?.code || `W-${(workerObj?.id || raw.userId || "0000").slice(0, 5).toUpperCase()}`,
      name: workerObj?.fullName || workerObj?.name || "Worker",
      avatarUrl: workerObj?.avatarUrl,
      trade: workerObj?.trade || "Artisan",
    },
    amount: Math.round(amountKobo / 100),
    requestedAt: requestedAtFormatted,
    destinationBank: {
      bankName: bankObj?.bankName || bankObj?.bankCode || "Bank Account",
      accountNumber: maskedAcct,
      accountName: bankObj?.verifiedName || bankObj?.accountName || workerObj?.fullName || "Account Holder",
      nameMatchStatus:
        bankObj?.nameMatchStatus ||
        (bankObj?.ownershipStatus === "MISMATCH" ? "MISMATCH" : "MATCH"),
    },
    status,
    assignedAdmin: assignedAdminName,
    riskNote: item.riskNote,
  };
}

export function mapBackendRefundToAdminRefund(item: BackendRefundItem): AdminRefund {
  const rawAmount = item.amountKobo ?? (item as any).amount ?? 0;
  const amountKobo = typeof rawAmount === "string" ? parseInt(rawAmount, 10) : rawAmount;

  let adminName = "Admin";
  if (item.assignedAdmin) {
    if (typeof item.assignedAdmin === "string") adminName = item.assignedAdmin;
    else if (typeof item.assignedAdmin === "object") {
      adminName = item.assignedAdmin.fullName || item.assignedAdmin.name || "Admin";
    }
  }

  const rawStatus = (item.status || "Pending").toLowerCase();
  const status: "Processed" | "Pending" | "Rejected" =
    rawStatus.includes("proc") || rawStatus === "succeeded"
      ? "Processed"
      : rawStatus.includes("rej") || rawStatus === "failed"
      ? "Rejected"
      : "Pending";

  const dateFormatted = item.createdAt
    ? new Date(item.createdAt).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Recently";

  return {
    id: item.id,
    transactionId: item.paymentId || item.transactionId || `TX-${item.id.slice(0, 6)}`,
    customer: {
      id: item.customer?.id || "",
      code: item.customer?.code || "C-000",
      name: item.customer?.fullName || item.customer?.name || "Customer",
    },
    worker: {
      id: item.worker?.id || "",
      code: item.worker?.code || "W-000",
      name: item.worker?.fullName || item.worker?.name || "Worker",
    },
    job: {
      id: item.job?.id || "JB-000",
      title: item.job?.title || "Marketplace Job",
    },
    amount: Math.round(amountKobo / 100),
    reason: item.reason || "Dispute resolution / cancellation refund",
    status,
    admin: adminName,
    date: dateFormatted,
  };
}

export function mapBackendWalletActivityToLedgerEntry(item: BackendWalletActivityItem): WalletLedgerEntry {
  const rawAmount = item.amountKobo ?? (item as any).amount ?? 0;
  const amountKobo = typeof rawAmount === "string" ? parseInt(rawAmount, 10) : rawAmount;

  const rawType = (item.type || "").toLowerCase();
  let type: WalletLedgerEntry["type"] = "Escrow credit";
  if (rawType.includes("fund") || rawType.includes("deposit")) {
    type = "Wallet funding";
  } else if (rawType.includes("withdr") || rawType.includes("payout")) {
    type = "Withdrawal payout";
  } else if (rawType.includes("adjust")) {
    type = "Admin adjustment";
  } else if (rawType.includes("fee") || rawType.includes("commiss")) {
    type = "Commission deduction";
  } else if (rawType.includes("debit")) {
    type = "Escrow debit";
  }

  const dateFormatted = item.createdAt
    ? new Date(item.createdAt).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Recently";

  const role = item.accountRole === "ARTISAN" ? "Worker" : item.accountRole || "Customer";
  const rawStatus = (item.status || "Successful").toLowerCase();
  const status: "Successful" | "Pending" | "Failed" =
    rawStatus.includes("succ") || rawStatus.includes("compl")
      ? "Successful"
      : rawStatus.includes("fail")
      ? "Failed"
      : "Pending";

  return {
    id: item.id,
    user: {
      id: item.account,
      name: item.accountName || "Account User",
      code: item.accountCode || `U-${item.account.slice(0, 5)}`,
      role,
    },
    type,
    amount: Math.round(amountKobo / 100),
    status,
    date: dateFormatted,
  };
}

// ============================================================================
// API Client Functions
// ============================================================================

/**
 * 1. Finance overview stats & metrics
 * GET /api/v1/admin/finance/overview?days=30
 */
export async function getAdminFinanceOverviewApi(
  days: number = 30
): Promise<BackendFinanceOverviewResponse> {
  return apiClient.get<BackendFinanceOverviewResponse>("/admin/finance/overview", {
    params: { days },
  });
}

/**
 * 2. List & filter booking transactions
 * GET /api/v1/admin/transactions
 */
export async function getAdminTransactionsApi(
  params?: GetAdminTransactionsParams
): Promise<BackendTransactionsListResponse> {
  const queryParams: Record<string, string | number> = {};
  if (params?.q) queryParams.q = params.q.trim();
  if (params?.status && params.status !== "ALL") queryParams.status = params.status;
  if (params?.method && params.method !== "ALL") queryParams.method = params.method;
  if (params?.from) queryParams.from = params.from;
  if (params?.to) queryParams.to = params.to;
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<BackendTransactionsListResponse | BackendTransactionItem[]>(
    "/admin/transactions",
    { params: queryParams }
  );

  if (Array.isArray(res)) {
    return {
      items: res,
      totalCount: res.length,
      nextCursor: null,
    };
  }

  return {
    items: res.items || [],
    totalCount: res.totalCount ?? res.items?.length ?? 0,
    nextCursor: res.nextCursor || null,
  };
}

/**
 * 3. Get single transaction detail
 * GET /api/v1/admin/transactions/{paymentId}
 */
export async function getAdminTransactionDetailApi(
  paymentId: string
): Promise<BackendTransactionItem> {
  return apiClient.get<BackendTransactionItem>(`/admin/transactions/${encodeURIComponent(paymentId)}`);
}

/**
 * 4. List platform wallet activity & ledger entries
 * GET /api/v1/admin/wallet-activity
 */
export async function getAdminWalletActivityApi(params?: {
  q?: string;
  account?: string;
  limit?: number;
  cursor?: string;
}): Promise<BackendWalletActivityResponse> {
  const queryParams: Record<string, string | number> = {};
  if (params?.q) queryParams.q = params.q.trim();
  if (params?.account) queryParams.account = params.account.trim();
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<BackendWalletActivityResponse | BackendWalletActivityItem[]>(
    "/admin/wallet-activity",
    { params: queryParams }
  );

  if (Array.isArray(res)) {
    return {
      items: res,
      totalCount: res.length,
      nextCursor: null,
    };
  }

  return {
    items: res.items || [],
    totalCount: res.totalCount ?? res.items?.length ?? 0,
    nextCursor: res.nextCursor || null,
    summary: res.summary,
  };
}

/**
 * 5. Download complete finance ledger CSV
 * GET /api/v1/admin/finance/export-ledger
 */
export async function exportAdminFinanceLedgerApi(): Promise<Blob> {
  return apiClient.get<Blob>("/admin/finance/export-ledger", {
    responseType: "blob",
  });
}

/**
 * 6. List withdrawal queue
 * GET /api/v1/admin/withdrawals
 */
export async function getAdminWithdrawalsQueueApi(params?: {
  q?: string;
  status?: string;
  assignedToMe?: boolean;
  limit?: number;
  cursor?: string;
}): Promise<BackendWithdrawalsListResponse> {
  const queryParams: Record<string, string | number | boolean> = {};
  if (params?.q) queryParams.q = params.q.trim();
  if (params?.status && params.status !== "ALL") queryParams.status = params.status;
  if (typeof params?.assignedToMe === "boolean") queryParams.assignedToMe = params.assignedToMe;
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<BackendWithdrawalsListResponse | BackendWithdrawalItem[]>(
    "/admin/withdrawals",
    { params: queryParams }
  );

  if (Array.isArray(res)) {
    return {
      items: res,
      totalCount: res.length,
      nextCursor: null,
    };
  }

  return {
    items: res.items || [],
    totalCount: res.totalCount ?? res.items?.length ?? 0,
    nextCursor: res.nextCursor || null,
  };
}

/**
 * 7. Get withdrawal review detail
 * GET /api/v1/admin/withdrawals/{transferId}
 */
export async function getAdminWithdrawalDetailApi(
  transferId: string
): Promise<BackendWithdrawalItem> {
  return apiClient.get<BackendWithdrawalItem>(`/admin/withdrawals/${encodeURIComponent(transferId)}`);
}

/**
 * 8. Assign admin reviewer to withdrawal
 * POST /api/v1/admin/withdrawals/{transferId}/assign
 */
export async function assignWithdrawalAdminApi(
  transferId: string,
  adminId: string | null
): Promise<{ success: boolean; assignedAdmin?: string | null }> {
  return apiClient.post<{ success: boolean; assignedAdmin?: string | null }>(
    `/admin/withdrawals/${encodeURIComponent(transferId)}/assign`,
    { adminId }
  );
}

/**
 * 9. Approve or Reject withdrawal
 * POST /api/v1/admin/withdrawals/{transferId}/decision
 */
export async function decideWithdrawalDecisionApi(
  transferId: string,
  payload: { decision: "APPROVE" | "REJECT"; reason: string }
): Promise<{ success: boolean; status: string }> {
  return apiClient.post<{ success: boolean; status: string }>(
    `/admin/withdrawals/${encodeURIComponent(transferId)}/decision`,
    payload
  );
}

/**
 * 10. Read global withdrawal policy
 * GET /api/v1/admin/withdrawal-policy
 */
export async function getAdminWithdrawalPolicyApi(): Promise<BackendWithdrawalPolicy> {
  return apiClient.get<BackendWithdrawalPolicy>("/admin/withdrawal-policy");
}

/**
 * 11. Update global withdrawal policy
 * PATCH /api/v1/admin/withdrawal-policy
 */
export async function updateAdminWithdrawalPolicyApi(payload: {
  enabled: boolean;
  minimum: number;
  maximum: number;
  dailyMaximum: number;
  flatFee: number;
}): Promise<BackendWithdrawalPolicy> {
  return apiClient.patch<BackendWithdrawalPolicy>("/admin/withdrawal-policy", payload);
}

/**
 * 12. List refunds queue
 * GET /api/v1/admin/refunds
 */
export async function getAdminRefundsQueueApi(params?: {
  q?: string;
  limit?: number;
  cursor?: string;
}): Promise<BackendRefundsListResponse> {
  const queryParams: Record<string, string | number> = {};
  if (params?.q) queryParams.q = params.q.trim();
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<BackendRefundsListResponse | BackendRefundItem[]>("/admin/refunds", {
    params: queryParams,
  });

  if (Array.isArray(res)) {
    return {
      items: res,
      totalCount: res.length,
      nextCursor: null,
    };
  }

  return {
    items: res.items || [],
    totalCount: res.totalCount ?? res.items?.length ?? 0,
    nextCursor: res.nextCursor || null,
  };
}

/**
 * 13. Get refund detail
 * GET /api/v1/admin/refunds/{refundId}
 */
export async function getAdminRefundDetailApi(refundId: string): Promise<BackendRefundItem> {
  return apiClient.get<BackendRefundItem>(`/admin/refunds/${encodeURIComponent(refundId)}`);
}

/**
 * 14. Assign admin reviewer to refund
 * POST /api/v1/admin/refunds/{refundId}/assign
 */
export async function assignRefundAdminApi(
  refundId: string,
  adminId: string | null
): Promise<{ success: boolean }> {
  return apiClient.post<{ success: boolean }>(
    `/admin/refunds/${encodeURIComponent(refundId)}/assign`,
    { adminId }
  );
}

/**
 * 15. Read commission policy
 * GET /api/v1/admin/finance/commission-policy
 */
export async function getAdminCommissionPolicyApi(): Promise<BackendCommissionPolicy> {
  return apiClient.get<BackendCommissionPolicy>("/admin/finance/commission-policy");
}

/**
 * 16. Publish updated commission policy
 * PATCH /api/v1/admin/finance/commission-policy
 */
export async function patchAdminCommissionPolicyApi(payload: {
  standardBasisPoints: number;
  categoryOverrides: Array<{ tradeId: string; basisPoints: number }>;
  withdrawal: {
    enabled: boolean;
    minimum: number;
    maximum: number;
    dailyMaximum: number;
    flatFee: number;
  };
}): Promise<BackendCommissionPolicy> {
  return apiClient.patch<BackendCommissionPolicy>("/admin/finance/commission-policy", payload);
}

// Retained legacy endpoints for provider actions
export async function finalizeTransferApi(id: string, otp: string): Promise<{ status: string }> {
  return apiClient.post(`/admin/transfers/${encodeURIComponent(id)}/finalize`, { otp });
}

export async function retryTransferApi(id: string): Promise<{ status: string }> {
  return apiClient.post(`/admin/transfers/${encodeURIComponent(id)}/retry`, {});
}

export async function reconcileRefundApi(id: string): Promise<{ status: string }> {
  return apiClient.post(`/admin/refunds/${encodeURIComponent(id)}/reconcile`, {});
}

// ============================================================================
// Legacy compatibility exports for app/(admin)/admin/finance/page.tsx
// ============================================================================

export type { AdminRefund };

export interface AdminBankAccount {
  id: string;
  accountNumber?: string;
  last4?: string;
  bankCode?: string;
  bankName: string;
  accountName: string;
  isPrimary?: boolean;
  approvedForPayout?: boolean;
}

export interface AdminTransfer {
  id: string;
  amount: string;
  amountKobo?: string;
  status: string;
  reference?: string;
  reason?: string;
  createdAt: string;
  artisanId?: string;
  kind?: string;
  bankAccount?: AdminBankAccount;
}

export async function decideWithdrawalApi(
  id: string,
  payload: { decision: "APPROVE" | "REJECT"; reason: string }
): Promise<{ success: boolean; status: string }> {
  return decideWithdrawalDecisionApi(id, payload);
}

export async function approvePayoutBankApi(
  id: string,
  payload?: { approved?: boolean; reason?: string }
): Promise<{ status: string }> {
  return apiClient.post(`/admin/payout-banks/${encodeURIComponent(id)}/approve`, payload || {});
}

export async function getAdminBanksApi(): Promise<AdminBankAccount[]> {
  try {
    const res = await apiClient.get<AdminBankAccount[] | { items: AdminBankAccount[] }>("/admin/payout-banks");
    return Array.isArray(res) ? res : res.items || [];
  } catch {
    return [];
  }
}

export async function getAdminTransfersApi(): Promise<AdminTransfer[]> {
  try {
    const res = await apiClient.get<AdminTransfer[] | { items: AdminTransfer[] }>("/admin/transfers");
    return Array.isArray(res) ? res : res.items || [];
  } catch {
    return [];
  }
}

export async function getAdminWithdrawalsApi(): Promise<AdminTransfer[]> {
  const res = await getAdminWithdrawalsQueueApi();
  return (res.items || []).map((w) => ({
    id: w.id,
    amount: String(w.amountKobo || 0),
    amountKobo: String(w.amountKobo || 0),
    status: w.status,
    reference: `WD-${w.id.slice(0, 8)}`,
    reason: w.riskNote,
    createdAt: w.requestedAt || "",
    artisanId: w.worker?.id,
    kind: "WITHDRAWAL",
    bankAccount: w.bankDetails
      ? {
          id: w.id,
          accountNumber: w.bankDetails.accountNumberMasked || w.bankDetails.accountNumber || "",
          last4: (w.bankDetails.accountNumberMasked || w.bankDetails.accountNumber || "0000").slice(-4),
          bankName: w.bankDetails.bankName,
          accountName: w.bankDetails.accountName,
          approvedForPayout: true,
        }
      : undefined,
  }));
}

export async function getAdminRefundsApi(): Promise<AdminRefund[]> {
  const res = await getAdminRefundsQueueApi();
  return (res.items || []).map(mapBackendRefundToAdminRefund);
}
