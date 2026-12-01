import { apiClient } from "./client";
import { AdminScheduledReport } from "@/features/admin/types";

// ============================================================================
// Backend Contracts (Admin Reports & Analytics API Contract)
// Prefix: /api/v1 · Administrator bearer token required. Requires REPORTS scope.
// Errors use { "error": { "code": "...", "message": "..." } }.
// ============================================================================

export type BackendAnalyticsMetric = "users" | "jobs" | "bookings" | "payments";
export type BackendAnalyticsInterval = "day" | "week" | "month";

export interface BackendAnalyticsOverview {
  period?: { from?: string | null; to?: string | null } | null;
  users?: number;
  jobPosts?: number;
  bookings?: number;
  completedBookings?: number;
  openCases?: number;
  successfulPayments?: number;
  grossVolumeKobo?: number | string;
  platformFeesKobo?: number | string;
  collectedKobo?: number | string;
}

export interface AdminAnalyticsOverview {
  from?: string;
  to?: string;
  users: number;
  jobPosts: number;
  bookings: number;
  completedBookings: number;
  openCases: number;
  successfulPayments: number;
  grossVolumeKobo: number;
  platformFeesKobo: number;
  collectedKobo: number;
}

export interface BackendAnalyticsSeriesPoint {
  date: string;
  value: number;
}

export interface BackendAnalyticsSeriesResponse {
  metric?: string;
  interval?: string;
  filters?: Record<string, unknown> | null;
  points?: BackendAnalyticsSeriesPoint[];
}

export interface GetAnalyticsSeriesParams {
  metric: BackendAnalyticsMetric;
  from: string;
  to: string;
  interval: BackendAnalyticsInterval;
  trade?: string;
  region?: string;
}

export interface GetAnalyticsQueryParams {
  from?: string;
  to?: string;
  region?: string;
  trade?: string;
}

export interface BackendAnalyticsExport {
  filename: string;
  contentType: string;
  csv: string;
}

export type BackendReportFrequency = "DAILY" | "WEEKLY" | "MONTHLY";
export type BackendReportStatus = "ACTIVE" | "PAUSED";
export type BackendReportSection =
  | "Users"
  | "Marketplace"
  | "Finance"
  | "Workers"
  | "Apprenticeship"
  | "Support"
  | "Disputes";

export interface BackendScheduledReport {
  id: string;
  name: string;
  frequency?: string | null;
  dayOfWeek?: string | null;
  timeUtc?: string | null;
  recipients?: string[] | null;
  sections?: string[] | null;
  status?: string | null;
  lastRunAt?: string | null;
  nextRunAt?: string | null;
  createdAt?: string | null;
}

export interface SaveReportSchedulePayload {
  name?: string;
  frequency?: BackendReportFrequency;
  dayOfWeek?: string;
  timeUtc?: string;
  recipients?: string[];
  sections?: BackendReportSection[];
  status?: BackendReportStatus;
}

// ============================================================================
// Helpers
// ============================================================================

function toKobo(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const num = typeof value === "string" ? parseFloat(value) : value;
  return isNaN(num) ? 0 : num;
}

function formatDate(value?: string | null): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function normalizeScheduleFrequency(raw?: string | null): AdminScheduledReport["frequency"] {
  const v = (raw || "").toUpperCase();
  if (v === "DAILY") return "DAILY";
  if (v === "MONTHLY") return "MONTHLY";
  return "WEEKLY";
}

// ============================================================================
// Data Mapper: Backend Scheduled Report -> Frontend AdminScheduledReport
// ============================================================================

export function mapBackendScheduleToAdminScheduledReport(
  item: BackendScheduledReport
): AdminScheduledReport {
  return {
    id: item.id,
    name: item.name,
    frequency: normalizeScheduleFrequency(item.frequency),
    dayOfWeek: item.dayOfWeek ?? undefined,
    time: item.timeUtc ?? "",
    recipients: item.recipients ?? [],
    sections: item.sections ?? [],
    lastSent: formatDate(item.lastRunAt),
    nextRunAt: item.nextRunAt ?? undefined,
    status: (item.status || "").toUpperCase() === "PAUSED" ? "PAUSED" : "ACTIVE",
  };
}

// ============================================================================
// API Client Functions
// ============================================================================

/** GET /api/v1/admin/analytics/overview?from=&to= */
export async function getAdminAnalyticsOverviewApi(
  params?: GetAnalyticsQueryParams
): Promise<AdminAnalyticsOverview> {
  const queryParams: Record<string, string> = {};
  if (params?.from) queryParams.from = params.from;
  if (params?.to) queryParams.to = params.to;

  const res = await apiClient.get<BackendAnalyticsOverview>("/admin/analytics/overview", {
    params: queryParams,
  });

  return {
    from: res.period?.from ?? params?.from,
    to: res.period?.to ?? params?.to,
    users: res.users ?? 0,
    jobPosts: res.jobPosts ?? 0,
    bookings: res.bookings ?? 0,
    completedBookings: res.completedBookings ?? 0,
    openCases: res.openCases ?? 0,
    successfulPayments: res.successfulPayments ?? 0,
    grossVolumeKobo: toKobo(res.grossVolumeKobo),
    platformFeesKobo: toKobo(res.platformFeesKobo),
    collectedKobo: toKobo(res.collectedKobo),
  };
}

/** GET /api/v1/admin/analytics/series?metric=&from=&to=&interval=&trade=&region= */
export async function getAdminAnalyticsSeriesApi(
  params: GetAnalyticsSeriesParams
): Promise<BackendAnalyticsSeriesPoint[]> {
  const queryParams: Record<string, string> = {
    metric: params.metric,
    from: params.from,
    to: params.to,
    interval: params.interval,
  };
  if (params.trade) queryParams.trade = params.trade;
  if (params.region) queryParams.region = params.region;

  const res = await apiClient.get<BackendAnalyticsSeriesResponse>("/admin/analytics/series", {
    params: queryParams,
  });

  return res.points ?? [];
}

/** GET /api/v1/admin/analytics/export?from=&to=&region=&trade= */
export async function getAdminAnalyticsExportApi(
  params?: GetAnalyticsQueryParams
): Promise<BackendAnalyticsExport> {
  const queryParams: Record<string, string> = {};
  if (params?.from) queryParams.from = params.from;
  if (params?.to) queryParams.to = params.to;
  if (params?.region) queryParams.region = params.region;
  if (params?.trade) queryParams.trade = params.trade;

  return apiClient.get<BackendAnalyticsExport>("/admin/analytics/export", {
    params: queryParams,
  });
}

/** GET /api/v1/admin/reports/schedules?limit=&status= */
export async function getAdminReportSchedulesApi(params?: {
  limit?: number;
  status?: BackendReportStatus;
}): Promise<AdminScheduledReport[]> {
  const queryParams: Record<string, string | number> = {};
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.status) queryParams.status = params.status;

  const res = await apiClient.get<
    { items?: BackendScheduledReport[]; data?: BackendScheduledReport[] } | BackendScheduledReport[]
  >("/admin/reports/schedules", { params: queryParams });

  const items = Array.isArray(res) ? res : res.items || res.data || [];
  return items.map(mapBackendScheduleToAdminScheduledReport);
}

/** POST /api/v1/admin/reports/schedules */
export async function createAdminReportScheduleApi(
  payload: SaveReportSchedulePayload
): Promise<BackendScheduledReport> {
  return apiClient.post<BackendScheduledReport, SaveReportSchedulePayload>(
    "/admin/reports/schedules",
    payload
  );
}

/** PATCH /api/v1/admin/reports/schedules/{id} */
export async function updateAdminReportScheduleApi(
  id: string,
  payload: SaveReportSchedulePayload
): Promise<BackendScheduledReport> {
  return apiClient.patch<BackendScheduledReport, SaveReportSchedulePayload>(
    `/admin/reports/schedules/${encodeURIComponent(id)}`,
    payload
  );
}

/** DELETE /api/v1/admin/reports/schedules/{id} */
export async function deleteAdminReportScheduleApi(id: string): Promise<unknown> {
  return apiClient.delete<unknown>(`/admin/reports/schedules/${encodeURIComponent(id)}`);
}

/** GET /api/v1/admin/analytics/report?from=&to=&region=&trade= */
export async function getAdminAnalyticsReportApi(params?: GetAnalyticsQueryParams): Promise<Record<string, unknown>> {
  const queryParams: Record<string, string> = {};
  if (params?.from) queryParams.from = params.from;
  if (params?.to) queryParams.to = params.to;
  if (params?.region) queryParams.region = params.region;
  if (params?.trade) queryParams.trade = params.trade;

  return apiClient.get<Record<string, unknown>>("/admin/analytics/report", {
    params: queryParams,
  });
}
