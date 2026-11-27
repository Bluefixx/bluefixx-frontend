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

// ============================================================================
// API Client Functions
// ============================================================================

/** GET /api/v1/admin/dashboard — overview queue counts. */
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
