import { apiClient } from "./client";
import { AdminContentItem, ContentKind, ContentAudienceScope } from "@/features/admin/types";

// ============================================================================
// Backend Contracts (Admin Content API Contract)
// Prefix: /api/v1 · Administrator bearer token required.
// Errors use { "error": { "code": "...", "message": "..." } }.
// ============================================================================

export type BackendContentStatus =
  | "Published"
  | "Pending review"
  | "Draft"
  | "Pending"
  | "Expired";

export interface BackendContentItem {
  id: string;
  kind: ContentKind;
  title: string;
  content: string;
  snippet?: string | null;
  category?: string | null;
  authorName?: string | null;
  authorRole?: string | null;
  targetAudience?: string | null;
  audienceScope?: ContentAudienceScope | null;
  status?: string | null;
  scheduledAt?: string | null;
  expiresAt?: string | null;
  updatedAt?: string | null;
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

export type BackendContentListResponse = BackendListEnvelope<BackendContentItem>;

// ============================================================================
// Query params & payloads
// ============================================================================

export interface GetAdminContentParams {
  kind?: ContentKind;
  status?: BackendContentStatus | "ALL";
  q?: string;
  limit?: number;
  cursor?: string;
}

export interface SaveAdminContentPayload {
  id?: string;
  kind: ContentKind;
  title: string;
  content: string;
  snippet?: string;
  category?: string;
  authorName?: string;
  authorRole?: string;
  targetAudience?: string;
  audienceScope?: ContentAudienceScope;
  status?: BackendContentStatus;
  scheduledAt?: string;
  expiresAt?: string;
}

// ============================================================================
// Helpers
// ============================================================================

const CONTENT_STATUSES: BackendContentStatus[] = [
  "Published",
  "Pending review",
  "Draft",
  "Pending",
  "Expired",
];

function normalizeContentStatus(raw?: string | null): AdminContentItem["status"] {
  if (!raw) return "Draft";
  const match = CONTENT_STATUSES.find((s) => s.toLowerCase() === raw.toLowerCase());
  return match ?? "Draft";
}

/** Format an ISO timestamp as a short display date, e.g. "14 Aug 2026". */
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

function normalizeList(
  res: BackendContentListResponse | BackendContentItem[]
): { items: BackendContentItem[]; totalCount: number; nextCursor: string | null } {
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
// Data Mapper: Backend Content -> Frontend AdminContentItem
// ============================================================================

export function mapBackendContentToAdminContentItem(
  item: BackendContentItem
): AdminContentItem {
  return {
    id: item.id,
    kind: item.kind,
    title: item.title,
    snippet: item.snippet ?? undefined,
    content: item.content,
    category: item.category ?? undefined,
    authorName: item.authorName ?? undefined,
    authorRole: item.authorRole ?? undefined,
    targetAudience: item.targetAudience || "All users",
    audienceScope: item.audienceScope ?? "ALL",
    status: normalizeContentStatus(item.status),
    updatedAt: formatDate(item.updatedAt),
    scheduledAt: item.scheduledAt ?? undefined,
    expiresAt: item.expiresAt ?? undefined,
  };
}

// ============================================================================
// API Client Functions
// ============================================================================

/**
 * List console content records.
 * GET /api/v1/admin/content?kind=ANNOUNCEMENT&status=Published&q=&limit=&cursor=
 */
export async function getAdminContentApi(
  params?: GetAdminContentParams
): Promise<{ items: BackendContentItem[]; totalCount: number; nextCursor: string | null }> {
  const queryParams: Record<string, string | number> = {};
  if (params?.kind) queryParams.kind = params.kind;
  if (params?.status && params.status !== "ALL") queryParams.status = params.status;
  if (params?.q) queryParams.q = params.q.trim();
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<BackendContentListResponse | BackendContentItem[]>(
    "/admin/content",
    { params: queryParams }
  );

  return normalizeList(res);
}

/**
 * Read a single console content record.
 * GET /api/v1/admin/content/{id}
 */
export async function getAdminContentDetailApi(id: string): Promise<BackendContentItem> {
  return apiClient.get<BackendContentItem>(`/admin/content/${encodeURIComponent(id)}`);
}

/**
 * Create (no id) or update (existing id) a console content record.
 * POST /api/v1/admin/content
 */
export async function saveAdminContentApi(
  payload: SaveAdminContentPayload
): Promise<BackendContentItem> {
  return apiClient.post<BackendContentItem, SaveAdminContentPayload>("/admin/content", payload);
}

/**
 * Delete a console content record (and any linked FAQ entry).
 * DELETE /api/v1/admin/content/{id}
 */
export async function deleteAdminContentApi(
  id: string
): Promise<{ id: string; deleted: boolean }> {
  return apiClient.delete<{ id: string; deleted: boolean }>(
    `/admin/content/${encodeURIComponent(id)}`
  );
}
