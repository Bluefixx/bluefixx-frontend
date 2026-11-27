import { apiClient } from "./client";
import { AdminAuditLog } from "@/features/admin/types";

// ============================================================================
// Backend Contracts (Admin Audit / Activity Log API Contract)
// Prefix: /api/v1 · Requires an admin bearer token with REPORTS scope.
// GET /admin/audits?target=&limit=&cursor= returns records newest-first:
//   { id, actorId, action, target, details, createdAt }
// Errors use { "error": { code, message } }.
// ============================================================================

export interface BackendAdminAuditItem {
  id: string;
  actorId?: string | null;
  /** Not part of the documented schema, tolerated if the backend includes it. */
  actorName?: string | null;
  action?: string | null;
  target?: string | null;
  details?: unknown;
  createdAt?: string | null;
}

interface BackendAuditListEnvelope {
  items?: BackendAdminAuditItem[];
  data?: BackendAdminAuditItem[];
  results?: BackendAdminAuditItem[];
  totalCount?: number;
  total?: number;
  nextCursor?: string | null;
  cursor?: string | null;
}

export interface GetAdminAuditsParams {
  /** Optional target UUID (user, booking, or entity) to scope activity. */
  target?: string;
  limit?: number;
  cursor?: string;
}

export interface AdminAuditPage {
  items: AdminAuditLog[];
  totalCount: number;
  nextCursor: string | null;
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

/** "withdrawal.approved" / "WithdrawalApproved" -> "Withdrawal approved". */
function humanizeAction(raw?: string | null): string {
  if (!raw) return "Activity";
  const spaced = raw
    .replace(/[_.]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
  if (!spaced) return "Activity";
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

/** Heuristic sensitivity flag derived from the action verb (no backend field). */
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

// ============================================================================
// Data Mapper: Backend Audit -> Frontend AdminAuditLog
// ============================================================================

export function mapBackendAuditToAdminAuditLog(item: BackendAdminAuditItem): AdminAuditLog {
  const detailsText = stringifyDetails(item.details);
  return {
    id: item.id,
    dateTime: formatDateTime(item.createdAt),
    adminName: item.actorName || item.actorId || "System",
    action: humanizeAction(item.action),
    isSensitive: isSensitiveAction(item.action),
    object: classifyObject(item.action),
    objectId: item.target || "—",
    change: detailsText,
    reason: typeof item.details === "string" ? item.details : undefined,
    actorId: item.actorId ?? undefined,
    target: item.target ?? undefined,
    details: detailsText,
    createdAt: item.createdAt ?? undefined,
  };
}

// ============================================================================
// API Client Functions
// ============================================================================

/** GET /api/v1/admin/audits?target=&limit=&cursor= */
export async function getAdminAuditsApi(params?: GetAdminAuditsParams): Promise<AdminAuditPage> {
  const queryParams: Record<string, string | number> = {};
  if (params?.target) queryParams.target = params.target.trim();
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<BackendAuditListEnvelope | BackendAdminAuditItem[]>("/admin/audits", {
    params: queryParams,
  });

  const rawItems = Array.isArray(res) ? res : res.items || res.data || res.results || [];
  const totalCount = Array.isArray(res)
    ? rawItems.length
    : res.totalCount ?? res.total ?? rawItems.length;
  const nextCursor = Array.isArray(res) ? null : res.nextCursor || res.cursor || null;

  return {
    items: rawItems.map(mapBackendAuditToAdminAuditLog),
    totalCount,
    nextCursor,
  };
}
