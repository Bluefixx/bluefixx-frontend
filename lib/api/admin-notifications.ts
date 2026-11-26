import { apiClient } from "./client";
import { AdminBroadcastNotification, AdminNotificationTemplate } from "@/features/admin/types";

// ============================================================================
// Backend Contracts (Admin Notifications API Contract)
// Prefix: /api/v1 · Administrator bearer authentication required.
// Errors use { "error": { "code": "...", "message": "..." } }.
// ============================================================================

export type BackendBroadcastStatus =
  | "SCHEDULED"
  | "PROCESSING"
  | "SENT"
  | "PARTIAL"
  | "FAILED"
  | "CANCELLED";

export type BackendBroadcastChannel = "IN_APP" | "EMAIL" | "SMS";

export type BackendBroadcastAudience =
  | "Workers"
  | "Customers"
  | "Talents"
  | "Pending verification"
  | "All users";

export type BackendBroadcastSegment =
  | "NONE"
  | "LAGOS"
  | "ABUJA"
  | "VERIFIED"
  | "ACTIVE_30D";

export interface BackendBroadcastItem {
  id: string;
  title?: string | null;
  subject?: string | null;
  message?: string | null;
  priority?: string | null;
  audience?: string | null;
  segmentFilter?: string | null;
  channels?: string[] | null;
  callToAction?: string | null;
  createdBy?: string | { fullName?: string; name?: string; email?: string } | null;
  createdAt?: string | null;
  scheduledAt?: string | null;
  recipientCount?: number | null;
  inAppRecipientCount?: number | null;
  status?: string | null;
  delivery?: Record<string, number> | null;
  failed?: Record<string, number> | null;
  testOnly?: boolean | null;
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

export type BackendBroadcastsListResponse = BackendListEnvelope<BackendBroadcastItem>;

export interface BackendNotificationTemplateItem {
  id: string;
  title: string;
  audience?: string | null;
  segmentFilter?: string | null;
  channels?: string[] | null;
  message?: string | null;
  callToAction?: string | null;
}

export type BackendNotificationTemplatesListResponse =
  BackendListEnvelope<BackendNotificationTemplateItem>;

// ============================================================================
// Query params & payloads
// ============================================================================

export interface GetAdminBroadcastsParams {
  status?: BackendBroadcastStatus | "ALL";
  limit?: number;
  cursor?: string;
}

export interface SendAdminBroadcastPayload {
  title: string;
  message: string;
  audience: BackendBroadcastAudience | string;
  segmentFilter: BackendBroadcastSegment | string;
  userIds?: string[];
  channels: BackendBroadcastChannel[];
  priority?: "NORMAL" | "HIGH" | "URGENT";
  callToAction?: string;
  scheduledAt?: string;
  testOnly?: boolean;
  pin: string;
}

export interface SaveAdminNotificationTemplatePayload {
  id?: string;
  title: string;
  audience?: string;
  segmentFilter?: string;
  channels?: BackendBroadcastChannel[];
  message?: string;
  callToAction?: string;
}

// ============================================================================
// Helpers
// ============================================================================

const CHANNEL_LABELS: Record<string, string> = {
  IN_APP: "In-app",
  INAPP: "In-app",
  EMAIL: "Email",
  SMS: "SMS",
};

/** Backend channel enum -> human label used across the UI. */
export function broadcastChannelLabel(raw: string): string {
  const key = (raw || "").toUpperCase().replace(/[\s-]/g, "_");
  return CHANNEL_LABELS[key] || raw;
}

function normalizeBroadcastStatus(raw?: string | null): AdminBroadcastNotification["status"] {
  const value = (raw || "").toUpperCase();
  if (value === "SENT") return "Successful";
  if (value === "PARTIAL") return "Partial";
  if (value === "FAILED") return "Failed";
  if (value === "CANCELLED") return "Cancelled";
  if (value === "SCHEDULED" || value === "PROCESSING") return "Pending";
  return "Successful";
}

function sumRecord(record?: Record<string, number> | null): number {
  if (!record) return 0;
  return Object.values(record).reduce((acc, curr) => acc + (Number(curr) || 0), 0);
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

function resolveCreatedBy(
  value?: string | { fullName?: string; name?: string; email?: string } | null
): string | undefined {
  if (!value) return undefined;
  if (typeof value === "string") return value;
  return value.fullName || value.name || value.email;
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

// ============================================================================
// Data Mappers (backend -> admin domain)
// ============================================================================

export function mapBackendBroadcastToAdminBroadcast(
  item: BackendBroadcastItem
): AdminBroadcastNotification {
  const deliveredFromChannels = sumRecord(item.delivery);
  const failedCount = sumRecord(item.failed);
  const recipientCount = item.recipientCount ?? item.inAppRecipientCount ?? 0;
  const deliveredCount = deliveredFromChannels || recipientCount;

  const rawChannels = item.channels || [];
  const channels = rawChannels.map(broadcastChannelLabel);
  const scheduled = Boolean(item.scheduledAt);

  return {
    id: item.id,
    subject: item.title || item.subject || "Untitled broadcast",
    message: item.message || "",
    audience: item.audience || "All users",
    segmentFilter: item.segmentFilter || "No further filter",
    channels: channels.length > 0 ? channels : ["In-app"],
    priority: item.priority || "NORMAL",
    callToAction: item.callToAction ?? undefined,
    delivery: scheduled ? "Scheduled" : "Immediately",
    sentAt: formatDateTime(item.createdAt || item.scheduledAt),
    deliveredCount,
    failedCount,
    status: normalizeBroadcastStatus(item.status),
    createdBy: resolveCreatedBy(item.createdBy),
  };
}

export function mapBackendTemplateToAdminNotificationTemplate(
  item: BackendNotificationTemplateItem
): AdminNotificationTemplate {
  const rawChannels = item.channels || [];
  return {
    id: item.id,
    title: item.title,
    audience: item.audience || "All users",
    segmentFilter: item.segmentFilter || "NONE",
    channels: rawChannels.map(broadcastChannelLabel),
    message: item.message || "",
    callToAction: item.callToAction ?? undefined,
  };
}

// ============================================================================
// API Client Functions — Broadcasts
// ============================================================================

/**
 * List broadcast history (in-app sends only create history records).
 * GET /api/v1/admin/broadcasts?limit=&cursor=&status=
 */
export async function getAdminBroadcastsApi(
  params?: GetAdminBroadcastsParams
): Promise<{ items: BackendBroadcastItem[]; totalCount: number; nextCursor: string | null }> {
  const queryParams: Record<string, string | number> = {};
  if (params?.status && params.status !== "ALL") queryParams.status = params.status;
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<BackendBroadcastsListResponse | BackendBroadcastItem[]>(
    "/admin/broadcasts",
    { params: queryParams }
  );

  return normalizeList(res);
}

/**
 * Read a single broadcast with channel outcomes.
 * GET /api/v1/admin/broadcasts/{id}
 */
export async function getAdminBroadcastDetailApi(id: string): Promise<BackendBroadcastItem> {
  return apiClient.get<BackendBroadcastItem>(`/admin/broadcasts/${encodeURIComponent(id)}`);
}

/**
 * Compose and send (or schedule/test) a broadcast. Requires the transaction PIN.
 * POST /api/v1/admin/broadcasts
 */
export async function sendAdminBroadcastApi(
  payload: SendAdminBroadcastPayload
): Promise<BackendBroadcastItem> {
  return apiClient.post<BackendBroadcastItem, SendAdminBroadcastPayload>(
    "/admin/broadcasts",
    payload
  );
}

/**
 * Retry failed channel deliveries for a broadcast.
 * POST /api/v1/admin/broadcasts/{id}/retry
 */
export async function retryAdminBroadcastApi(
  id: string,
  pin: string
): Promise<BackendBroadcastItem> {
  return apiClient.post<BackendBroadcastItem, { pin: string }>(
    `/admin/broadcasts/${encodeURIComponent(id)}/retry`,
    { pin }
  );
}

// ============================================================================
// API Client Functions — Templates
// ============================================================================

/**
 * List saved notification templates.
 * GET /api/v1/admin/notification-templates
 */
export async function getAdminNotificationTemplatesApi(): Promise<BackendNotificationTemplateItem[]> {
  const res = await apiClient.get<
    BackendNotificationTemplatesListResponse | BackendNotificationTemplateItem[]
  >("/admin/notification-templates");

  return normalizeList(res).items;
}

/**
 * Create (no id) or update (existing id) a template.
 * POST /api/v1/admin/notification-templates
 */
export async function saveAdminNotificationTemplateApi(
  payload: SaveAdminNotificationTemplatePayload
): Promise<BackendNotificationTemplateItem> {
  return apiClient.post<BackendNotificationTemplateItem, SaveAdminNotificationTemplatePayload>(
    "/admin/notification-templates",
    payload
  );
}

/**
 * Delete a saved template.
 * DELETE /api/v1/admin/notification-templates/{id}
 */
export async function deleteAdminNotificationTemplateApi(
  id: string
): Promise<{ id: string; deleted: boolean }> {
  return apiClient.delete<{ id: string; deleted: boolean }>(
    `/admin/notification-templates/${encodeURIComponent(id)}`
  );
}
