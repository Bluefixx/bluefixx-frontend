import { apiClient } from "./client";
import { AdminAuditLog } from "@/features/admin/types";

// ============================================================================
// Backend Contracts (Admin Activity Logs & Audit Report API Contract)
// Prefix: /api/v1 · Requires an admin bearer token with REPORTS scope.
// GET /admin/audits returns a cursor-paginated envelope:
//   { items, totalCount, sensitiveCount, admins, objectTypes, nextCursor }
// Errors use { "error": { code, message } }.
// ============================================================================

export type AuditSensitivity = "ALL" | "SENSITIVE" | "STANDARD";
export type AuditCategory = "ALL" | "SENSITIVE" | "FINANCE" | "SECURITY";

export interface BackendAdminAuditItem {
  id: string;
  actorId?: string | null;
  /** Admin display name resolved by the backend. */
  adminName?: string | null;
  adminEmail?: string | null;
  /** Tolerated alias for `adminName` on older payloads. */
  actorName?: string | null;
  action?: string | null;
  target?: string | null;
  /** Entity/object type, e.g. `Withdrawal`, `Verification`, `Settings`. */
  objectType?: string | null;
  sensitivity?: string | null;
  isSensitive?: boolean | null;
  status?: string | null;
  ipAddress?: string | null;
  details?: unknown;
  createdAt?: string | null;
}

export interface BackendAuditAdminRef {
  id: string;
  fullName?: string | null;
}

interface BackendAuditListEnvelope {
  items?: BackendAdminAuditItem[];
  data?: BackendAdminAuditItem[];
  results?: BackendAdminAuditItem[];
  totalCount?: number;
  total?: number;
  sensitiveCount?: number;
  admins?: BackendAuditAdminRef[];
  objectTypes?: string[];
  nextCursor?: string | null;
  cursor?: string | null;
}

export interface GetAdminAuditsParams {
  /** Free-text search across action, target, objectType, and admin name. */
  q?: string;
  /** Filter by acting administrator id. */
  actorId?: string;
  /** Filter by entity/object type. */
  objectType?: string;
  sensitivity?: AuditSensitivity;
  category?: AuditCategory;
  /** Exact target/object id filter. */
  target?: string;
  from?: string; // ISO 8601
  to?: string;   // ISO 8601
  limit?: number;
  cursor?: string;
}

export interface AdminAuditPage {
  items: AdminAuditLog[];
  totalCount: number;
  sensitiveCount: number;
  /** Admin filter options supplied by the backend (exhaustive). */
  admins: BackendAuditAdminRef[];
  /** Object-type filter options supplied by the backend (exhaustive). */
  objectTypes: string[];
  nextCursor: string | null;
}

export interface AdminAuditExportParams {
  format?: "CSV" | "JSON";
  q?: string;
  actorId?: string;
  objectType?: string;
  category?: AuditCategory;
  sensitivity?: AuditSensitivity;
  target?: string;
  from?: string;
  to?: string;
  reason?: string;
}

export interface AdminAuditExportResponse {
  filename: string;
  contentType: string;
  exportedAt: string;
  exportedBy: string;
  sha256: string;
  recordCount: number;
  content: string;
}

// ============================================================================
// Helpers
// ============================================================================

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
    hour12: false,
  });
}

/** "withdrawal.approved" / "WithdrawalApproved" / "WITHDRAWAL_DECISION" -> "Withdrawal decision". */
function humanizeAction(raw?: string | null): string {
  if (!raw) return "Activity";
  let spaced = raw
    .replace(/[_.]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
  if (!spaced) return "Activity";
  // SCREAMING_SNAKE → sentence case.
  if (spaced === spaced.toUpperCase()) spaced = spaced.toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** Best-effort classification of the affected object from the action verb. */
function classifyObject(action?: string | null): string {
  const a = (action || "").toLowerCase();
  if (a.includes("withdraw")) return "Withdrawal";
  if (a.includes("refund")) return "Refund";
  if (a.includes("verif") || a.includes("artisan") || a.includes("nin") || a.includes("kyc")) {
    return "Verification";
  }
  if (a.includes("permission")) return "Role";
  if (a.includes("role")) return "Role";
  if (a.includes("admin") || a.includes("invitation")) return "Administrator";
  if (a.includes("setting") || a.includes("policy") || a.includes("commission")) return "Settings";
  if (a.includes("dispute") || a.includes("arbitrat")) return "Dispute";
  if (a.includes("case") || a.includes("ticket") || a.includes("support")) return "Support ticket";
  if (a.includes("suspend") || a.includes("user") || a.includes("account") || a.includes("ban")) {
    return "User";
  }
  if (a.includes("job") || a.includes("booking")) return "Job";
  if (
    a.includes("payment") ||
    a.includes("transfer") ||
    a.includes("payout") ||
    a.includes("wallet") ||
    a.includes("escrow")
  ) {
    return "Payment";
  }
  return "Record";
}

const SENSITIVE_KEYWORDS = [
  "approve",
  "reject",
  "suspend",
  "ban",
  "refund",
  "withdraw",
  "payout",
  "transfer",
  "role",
  "permission",
  "setting",
  "policy",
  "commission",
  "delete",
  "mfa",
  "freeze",
  "arbitrat",
  "resolve",
  "disable",
  "revoke",
];

/** Fallback sensitivity heuristic used only when the backend omits the flag. */
function isSensitiveAction(action?: string | null): boolean {
  const a = (action || "").toLowerCase();
  return SENSITIVE_KEYWORDS.some((keyword) => a.includes(keyword));
}

function stringifyDetails(details: unknown): string {
  if (details === null || details === undefined || details === "") return "—";
  if (typeof details === "string") return details;
  try {
    return JSON.stringify(details);
  } catch {
    return String(details);
  }
}

/** Pulls a human reason out of a structured `details` payload when present. */
function extractReason(details: unknown): string | undefined {
  if (details && typeof details === "object" && !Array.isArray(details)) {
    const reason = (details as Record<string, unknown>).reason;
    if (typeof reason === "string" && reason.trim()) return reason;
  }
  return undefined;
}

// ============================================================================
// Data Mapper: Backend Audit -> Frontend AdminAuditLog
// ============================================================================

export function mapBackendAuditToAdminAuditLog(item: BackendAdminAuditItem): AdminAuditLog {
  const detailsText = stringifyDetails(item.details);
  const objectType = item.objectType || classifyObject(item.action);

  const isSensitive =
    typeof item.isSensitive === "boolean"
      ? item.isSensitive
      : item.sensitivity
      ? item.sensitivity.toUpperCase() === "SENSITIVE"
      : isSensitiveAction(item.action);

  return {
    id: item.id,
    dateTime: formatDateTime(item.createdAt),
    adminName: item.adminName || item.actorName || item.actorId || "System",
    adminEmail: item.adminEmail ?? undefined,
    action: humanizeAction(item.action),
    isSensitive,
    sensitivity: item.sensitivity ?? (isSensitive ? "SENSITIVE" : "STANDARD"),
    status: item.status ?? undefined,
    object: objectType,
    objectType: item.objectType ?? undefined,
    objectId: item.target || "—",
    change: detailsText,
    ipAddress: item.ipAddress ?? undefined,
    reason: typeof item.details === "string" ? item.details : extractReason(item.details),
    actorId: item.actorId ?? undefined,
    target: item.target ?? undefined,
    details: detailsText,
    createdAt: item.createdAt ?? undefined,
  };
}

// ============================================================================
// API Client Functions
// ============================================================================

/**
 * GET /api/v1/admin/audits
 * Server-side filtered, cursor-paginated audit trail (newest-first).
 */
export async function getAdminAuditsApi(params?: GetAdminAuditsParams): Promise<AdminAuditPage> {
  const queryParams: Record<string, string | number> = {};
  if (params?.q?.trim()) queryParams.q = params.q.trim();
  if (params?.actorId && params.actorId !== "ALL") queryParams.actorId = params.actorId;
  if (params?.objectType && params.objectType !== "ALL") queryParams.objectType = params.objectType;
  if (params?.sensitivity && params.sensitivity !== "ALL") queryParams.sensitivity = params.sensitivity;
  if (params?.category && params.category !== "ALL") queryParams.category = params.category;
  if (params?.target?.trim()) queryParams.target = params.target.trim();
  if (params?.from) queryParams.from = params.from;
  if (params?.to) queryParams.to = params.to;
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<BackendAuditListEnvelope | BackendAdminAuditItem[]>("/admin/audits", {
    params: queryParams,
  });

  const rawItems = Array.isArray(res) ? res : res.items || res.data || res.results || [];
  const items = rawItems.map(mapBackendAuditToAdminAuditLog);
  const isArray = Array.isArray(res);

  return {
    items,
    totalCount: isArray ? rawItems.length : res.totalCount ?? res.total ?? rawItems.length,
    sensitiveCount: isArray
      ? rawItems.filter((i) => mapBackendAuditToAdminAuditLog(i).isSensitive).length
      : res.sensitiveCount ?? items.filter((i) => i.isSensitive).length,
    admins: isArray ? [] : res.admins || [],
    objectTypes: isArray ? [] : res.objectTypes || [],
    nextCursor: isArray ? null : res.nextCursor || res.cursor || null,
  };
}

/**
 * GET /api/v1/admin/audits/export?format=&category=&sensitivity=&from=&to=&reason=
 * Returns a signed (SHA-256) CSV/JSON compliance export payload.
 */
export async function exportAdminAuditsApi(
  params?: AdminAuditExportParams
): Promise<AdminAuditExportResponse> {
  const queryParams: Record<string, string> = {};
  queryParams.format = params?.format || "CSV";
  if (params?.q?.trim()) queryParams.q = params.q.trim();
  if (params?.actorId && params.actorId !== "ALL") queryParams.actorId = params.actorId;
  if (params?.objectType && params.objectType !== "ALL") queryParams.objectType = params.objectType;
  if (params?.category && params.category !== "ALL") queryParams.category = params.category;
  if (params?.sensitivity && params.sensitivity !== "ALL") queryParams.sensitivity = params.sensitivity;
  if (params?.target?.trim()) queryParams.target = params.target.trim();
  if (params?.from) queryParams.from = params.from;
  if (params?.to) queryParams.to = params.to;
  if (params?.reason?.trim()) queryParams.reason = params.reason.trim();

  return apiClient.get<AdminAuditExportResponse>("/admin/audits/export", {
    params: queryParams,
  });
}
