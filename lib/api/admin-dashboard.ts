import { apiClient } from "./client";
import { AdminDashboardCounts } from "@/features/admin/types";

// ============================================================================
// Backend Contracts (Admin Dashboard API Contract)
// Prefix: /api/v1 · Requires an admin bearer token with ADMIN scope.
// Errors use { "error": { code, message } }.
// ============================================================================

export interface BackendAdminDashboardResponse {
  users?: number;
  artisansPending?: number;
  jobs?: number;
  activeBookings?: number;
  openCases?: number;
  pendingWithdrawals?: number;
  pendingTrainingRefunds?: number;
}

// ── Full overview (GET /admin/dashboard/overview) ────────────────────────────

export type DashboardRange = "today" | "7d" | "30d" | "90d" | "custom";

export interface BackendDashboardPeriod {
  range?: string;
  from?: string;
  to?: string;
}

export interface BackendDashboardAttention {
  totalOpen?: number;
  openDisputes?: number;
  failedWithdrawals?: number;
  safetyIncidents?: number;
  workersPendingVerification?: number;
  supportTickets?: number;
  activeJobsRequiringAttention?: number;
  reportedReviews?: number;
  refundsAwaitingApproval?: number;
  refundsAwaitingApprovalKobo?: string | number;
}

export interface BackendDashboardHeadline {
  platformTurnoverKobo?: string | number;
  platformTurnoverDelta?: string | null;
  grossTransactionVolumeKobo?: string | number;
  grossTransactionVolumeDelta?: string | null;
}

export interface BackendDashboardKpis {
  activeJobs?: number;
  jobsCompleted?: number;
  totalUsers?: number;
  verifiedWorkers?: number;
  customers?: number;
  talents?: number;
  openDisputes?: number;
  totalTransactions?: number;
  returnCustomerRate?: number;
}

export interface BackendDashboardAnalyticsPoint {
  date: string;
  turnoverKobo?: string | number;
  escrowHeldKobo?: string | number;
  refundsKobo?: string | number;
}

export interface BackendDashboardAnalyticsChart {
  totals?: {
    turnoverKobo?: string | number;
    escrowHeldKobo?: string | number;
    refundsKobo?: string | number;
  };
  points?: BackendDashboardAnalyticsPoint[];
}

export interface BackendDashboardTradeStat {
  trade: string;
  count: number;
  percent: number;
}

export interface BackendDashboardLocationStat {
  location: string;
  count: number;
  percent: number;
}

export interface BackendDashboardWorkerStat {
  id: string;
  name: string;
  trade?: string;
  area?: string;
  rating?: number;
  completedJobs?: number;
}

export interface BackendDashboardSensitiveAction {
  id: string;
  timestamp: string;
  actorId?: string;
  adminName?: string;
  action?: string;
  reference?: string;
  status?: string;
  sensitivity?: string;
  objectType?: string;
}

export interface BackendDashboardOverviewResponse {
  period?: BackendDashboardPeriod;
  attention?: BackendDashboardAttention;
  headline?: BackendDashboardHeadline;
  kpis?: BackendDashboardKpis;
  analyticsChart?: BackendDashboardAnalyticsChart;
  mostRequestedTrades?: BackendDashboardTradeStat[];
  mostActiveLocations?: BackendDashboardLocationStat[];
  mostActiveWorkers?: BackendDashboardWorkerStat[];
  recentSensitiveActions?: BackendDashboardSensitiveAction[];
}

export interface GetAdminDashboardOverviewParams {
  range?: DashboardRange;
  from?: string; // ISO 8601 — used when range=custom
  to?: string;   // ISO 8601
}

// ============================================================================
// API Client Functions
// ============================================================================

/** GET /api/v1/admin/dashboard — lightweight overview queue counts. */
export async function getAdminDashboardApi(): Promise<AdminDashboardCounts> {
  const res = await apiClient.get<BackendAdminDashboardResponse>("/admin/dashboard");
  return {
    users: res.users ?? 0,
    artisansPending: res.artisansPending ?? 0,
    jobs: res.jobs ?? 0,
    activeBookings: res.activeBookings ?? 0,
    openCases: res.openCases ?? 0,
    pendingWithdrawals: res.pendingWithdrawals ?? 0,
    pendingTrainingRefunds: res.pendingTrainingRefunds ?? 0,
  };
}

/** GET /api/v1/admin/dashboard/overview?range=&from=&to= — full ops dashboard. */
export async function getAdminDashboardOverviewApi(
  params?: GetAdminDashboardOverviewParams
): Promise<BackendDashboardOverviewResponse> {
  const queryParams: Record<string, string> = {};
  if (params?.range) queryParams.range = params.range;
  if (params?.from) queryParams.from = params.from;
  if (params?.to) queryParams.to = params.to;

  return apiClient.get<BackendDashboardOverviewResponse>("/admin/dashboard/overview", {
    params: queryParams,
  });
}
