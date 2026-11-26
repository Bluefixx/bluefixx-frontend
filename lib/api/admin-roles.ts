import { apiClient } from "./client";
import { AdminMfaStatus, AdminRoleUser } from "@/features/admin/types";

// ============================================================================
// Backend Contracts (Admin Administrators and Roles API Contract)
// Prefix: /api/v1 · Admin bearer authentication required.
// The `ADMIN` permission grants administrator management; empty staffPermissions
// retains legacy full-admin access. Non-empty permissions are checked against
// route scopes.
// ============================================================================

export type BackendAdminPermission =
  | "ADMIN"
  | "USERS"
  | "JOBS"
  | "FINANCE"
  | "SUPPORT"
  | "IDENTITY"
  | "CONTENT"
  | "NOTIFICATIONS"
  | "REPORTS";

export interface BackendAdminRolePreset {
  id?: string;
  name: string;
  permissions: string[];
  description?: string;
}

export interface BackendAdministratorItem {
  id: string;
  fullName: string;
  email: string;
  avatarUrl?: string | null;
  role?: string | null;
  roles?: string[];
  staffPermissions?: string[] | null;
  status?: string | null;
  mfaStatus?: string | null;
  mfaMethod?: string | null;
  lastActive?: string | null;
}

export interface BackendAdministratorInvitationItem {
  id: string;
  fullName?: string | null;
  email: string;
  role?: string | null;
  permissions?: string[] | null;
  status?: string | null;
  enforceMfa?: boolean | null;
  expiresAt?: string | null;
  createdAt?: string | null;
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

export type BackendAdministratorsListResponse = BackendListEnvelope<BackendAdministratorItem>;
export type BackendAdminRolesResponse =
  | BackendListEnvelope<BackendAdminRolePreset>
  | BackendAdminRolePreset[];
export type BackendAdministratorInvitationsListResponse =
  BackendListEnvelope<BackendAdministratorInvitationItem>;

// ============================================================================
// Query params & payloads
// ============================================================================

export interface GetAdminAdministratorsParams {
  q?: string;
  status?: "active" | "disabled";
  limit?: number;
  cursor?: string;
}

export interface CreateAdminInvitationPayload {
  fullName: string;
  email: string;
  role?: string;
  permissions?: BackendAdminPermission[];
  enforceMfa?: boolean;
}

export interface UpdateAdminAdministratorPayload {
  permissions?: BackendAdminPermission[];
  role?: string;
  enabled?: boolean;
  mfaStatus?: AdminMfaStatus;
}

export interface AdminInvitationResult {
  id: string;
  email: string;
  expiresAt?: string | null;
  status?: string;
  emailSent?: boolean;
}

// ============================================================================
// Permission metadata (presentation labels for the 9 backend permission scopes)
// ============================================================================

export interface AdminPermissionMeta {
  key: BackendAdminPermission;
  label: string;
  description: string;
}

export const ADMIN_PERMISSION_META: AdminPermissionMeta[] = [
  { key: "ADMIN", label: "Administrator Management", description: "Invite staff, assign roles, and manage console access." },
  { key: "USERS", label: "User Accounts", description: "View, suspend, and manage customer, worker, and talent accounts." },
  { key: "JOBS", label: "Jobs & Bookings", description: "Oversee marketplace job posts, bookings, and trades." },
  { key: "FINANCE", label: "Finance & Settlements", description: "Release escrow, approve payouts, and issue refunds." },
  { key: "SUPPORT", label: "Support & Disputes", description: "Triage support tickets and arbitrate disputes." },
  { key: "IDENTITY", label: "Identity Verification", description: "Review KYC documents and approve worker verification." },
  { key: "CONTENT", label: "Content & Help Center", description: "Manage FAQs, testimonials, announcements, and help articles." },
  { key: "NOTIFICATIONS", label: "Notifications", description: "Send broadcasts and manage notification templates." },
  { key: "REPORTS", label: "Reports & Audit", description: "Generate operational reports and export audit logs." },
];

// ============================================================================
// Helpers
// ============================================================================

const MFA_STATUSES: AdminMfaStatus[] = ["ENFORCED", "PENDING_SETUP", "DISABLED"];

function normalizeMfaStatus(
  raw?: string | null,
  enabled = true
): AdminMfaStatus {
  if (!raw) return enabled ? "PENDING_SETUP" : "DISABLED";
  const value = raw.toUpperCase().replace(/[\s-]/g, "_");
  const match = MFA_STATUSES.find((s) => s === value);
  return match ?? "DISABLED";
}

function normalizeMfaMethod(
  raw?: string | null
): AdminRoleUser["mfaMethod"] {
  const value = (raw || "").toUpperCase().replace(/[\s-]/g, "_");
  if (value === "AUTHENTICATOR_APP" || value === "APP") return "AUTHENTICATOR_APP";
  if (value === "SMS_2FA" || value === "SMS") return "SMS_2FA";
  return undefined;
}

/** Relative "last active" label, e.g. "5 min ago", falling back to a date. */
function formatRelative(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (isNaN(date.getTime())) return value;
  const diffMs = Date.now() - date.getTime();
  if (diffMs < 0) return "Just now";
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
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

export function mapBackendAdministratorToAdminRoleUser(
  item: BackendAdministratorItem
): AdminRoleUser {
  const disabled = (item.status || "").toLowerCase() === "disabled";
  const role = item.role || item.roles?.[0] || "Administrator";

  return {
    id: item.id,
    fullName: item.fullName || "Unnamed administrator",
    email: item.email || "",
    avatarUrl: item.avatarUrl ?? undefined,
    role,
    status: disabled ? "Suspended" : "Active",
    mfaStatus: normalizeMfaStatus(item.mfaStatus, !disabled),
    mfaMethod: normalizeMfaMethod(item.mfaMethod),
    lastActive: formatRelative(item.lastActive),
    permissions: item.staffPermissions ?? [],
  };
}

export function mapBackendInvitationToAdminRoleUser(
  item: BackendAdministratorInvitationItem
): AdminRoleUser {
  return {
    id: item.id,
    fullName: item.fullName || item.email,
    email: item.email || "",
    role: item.role || "Support Agent",
    status: "Invited",
    mfaStatus: item.enforceMfa === false ? "DISABLED" : "PENDING_SETUP",
    lastActive: "—",
    permissions: item.permissions ?? [],
    invitationId: item.id,
    invitationExpiresAt: item.expiresAt ?? undefined,
  };
}

// ============================================================================
// API Client Functions
// ============================================================================

/**
 * Named role presets and their permission arrays.
 * GET /api/v1/admin/roles
 */
export async function getAdminRolesApi(): Promise<BackendAdminRolePreset[]> {
  const res = await apiClient.get<BackendAdminRolesResponse>("/admin/roles");
  return normalizeList<BackendAdminRolePreset>(res).items;
}

/**
 * Administrator directory.
 * GET /api/v1/admin/administrators?limit=&q=&status=&cursor=
 */
export async function getAdminAdministratorsApi(
  params?: GetAdminAdministratorsParams
): Promise<{ items: BackendAdministratorItem[]; totalCount: number; nextCursor: string | null }> {
  const queryParams: Record<string, string | number> = {};
  if (params?.q) queryParams.q = params.q.trim();
  if (params?.status) queryParams.status = params.status;
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<
    BackendAdministratorsListResponse | BackendAdministratorItem[]
  >("/admin/administrators", { params: queryParams });

  return normalizeList(res);
}

/**
 * Invite a new administrator (sends a single-use setup link valid 24h).
 * POST /api/v1/admin/administrator-invitations
 */
export async function createAdminInvitationApi(
  payload: CreateAdminInvitationPayload
): Promise<AdminInvitationResult> {
  return apiClient.post<AdminInvitationResult, CreateAdminInvitationPayload>(
    "/admin/administrator-invitations",
    payload
  );
}

/**
 * List administrator invitations (never returns raw tokens/hashes).
 * GET /api/v1/admin/administrator-invitations?limit=&cursor=
 */
export async function getAdminInvitationsApi(params?: {
  limit?: number;
  cursor?: string;
}): Promise<{
  items: BackendAdministratorInvitationItem[];
  totalCount: number;
  nextCursor: string | null;
}> {
  const queryParams: Record<string, string | number> = {};
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<
    BackendAdministratorInvitationsListResponse | BackendAdministratorInvitationItem[]
  >("/admin/administrator-invitations", { params: queryParams });

  return normalizeList(res);
}

/**
 * Revoke a pending invitation (accepted invitations cannot be revoked).
 * DELETE /api/v1/admin/administrator-invitations/{id}
 */
export async function revokeAdminInvitationApi(id: string): Promise<{ id: string }> {
  return apiClient.delete<{ id: string }>(
    `/admin/administrator-invitations/${encodeURIComponent(id)}`
  );
}

/**
 * Change access: permissions, role, enabled, and/or mfaStatus.
 * PATCH /api/v1/admin/administrators/{id}
 */
export async function updateAdminAdministratorApi(
  id: string,
  payload: UpdateAdminAdministratorPayload
): Promise<BackendAdministratorItem> {
  return apiClient.patch<BackendAdministratorItem, UpdateAdminAdministratorPayload>(
    `/admin/administrators/${encodeURIComponent(id)}`,
    payload
  );
}

/**
 * Remove the ADMIN role while preserving other roles.
 * DELETE /api/v1/admin/administrators/{id}
 */
export async function deleteAdminAdministratorApi(
  id: string
): Promise<{ id: string; adminAccess: boolean }> {
  return apiClient.delete<{ id: string; adminAccess: boolean }>(
    `/admin/administrators/${encodeURIComponent(id)}`
  );
}
