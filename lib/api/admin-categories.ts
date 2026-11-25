import { apiClient } from "./client";
import { AdminTradeCategory, AdminTradeSubcategory } from "@/features/admin/types";

// ============================================================================
// Backend Contracts (Admin Trades and Service Categories API Contract)
// ============================================================================

export interface BackendServiceItem {
  id?: string;
  name: string;
  slug: string;
  description?: string;
  active?: boolean;
  rank?: number;
}

export interface BackendTradeItem {
  id: string;
  name: string;
  category?: string;
  active?: boolean;
  status?: "ACTIVE" | "INACTIVE" | "Active" | "Inactive";
  warrantyDays?: number;
  verificationRequirements?: string[];
  subcategories?: BackendServiceItem[] | string[];
  services?: BackendServiceItem[];
  activeWorkers?: number;
  activeWorkerCount?: number;
  jobs30d?: number;
  jobsLast30Days?: number;
  avgJobValue?: string | number;
  avgJobValueKobo?: string | number;
  demand?: "HIGH" | "MEDIUM" | "LOW" | "High" | "Medium" | "Low";
  commissionRule?: {
    id: string;
    basisPoints: number;
    name?: string;
  } | null;
  trainingEnrollmentsCount?: number;
  deactivationReason?: string;
}

export interface GetAdminTradesParams {
  q?: string;
  status?: "ACTIVE" | "INACTIVE";
  limit?: number;
  cursor?: string;
}

export interface BackendTradesListResponse {
  items: BackendTradeItem[];
  totalCount?: number;
  nextCursor?: string | null;
}

export interface CreateTradePayload {
  id?: string;
  name: string;
  category?: string;
  active: boolean;
  warrantyDays?: number;
  verificationRequirements?: string[];
}

export interface PatchTradeConfigPayload {
  name: string;
  category?: string;
  active: boolean;
  warrantyDays?: number;
  verificationRequirements?: string[];
  subcategories: Array<{
    id?: string;
    name: string;
    slug: string;
    description?: string;
    active?: boolean;
  }>;
}

// ============================================================================
// Data Adapter: Backend Trade -> Frontend AdminTradeCategory
// ============================================================================

export function mapBackendTradeToAdminTrade(item: BackendTradeItem): AdminTradeCategory {
  // Normalize Status
  const isActive =
    typeof item.active === "boolean"
      ? item.active
      : item.status === "ACTIVE" || item.status === "Active";
  const status: "Active" | "Inactive" = isActive ? "Active" : "Inactive";

  // Normalize Demand
  const rawDemand = (item.demand || "MEDIUM").toUpperCase();
  const demand: "High" | "Medium" | "Low" =
    rawDemand === "HIGH" ? "High" : rawDemand === "LOW" ? "Low" : "Medium";

  // Normalize Subcategories
  const subcategoryList = item.services || item.subcategories || [];
  const subcategoryNames: string[] = [];
  const subcategoryDetails: AdminTradeSubcategory[] = [];

  subcategoryList.forEach((sub, idx) => {
    if (typeof sub === "string") {
      subcategoryNames.push(sub);
      subcategoryDetails.push({
        name: sub,
        slug: sub.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
        rank: idx + 1,
      });
    } else if (typeof sub === "object" && sub !== null) {
      if (sub.active !== false) {
        subcategoryNames.push(sub.name);
      }
      subcategoryDetails.push({
        id: sub.id,
        name: sub.name,
        slug: sub.slug || sub.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
        rank: sub.rank || idx + 1,
      });
    }
  });

  const activeWorkers = item.activeWorkers ?? item.activeWorkerCount ?? 0;
  const jobs30d = item.jobs30d ?? item.jobsLast30Days ?? 0;

  // Normalize Average Job Value (kobo)
  let avgJobValueKobo = 0;
  if (item.avgJobValueKobo !== undefined) {
    avgJobValueKobo =
      typeof item.avgJobValueKobo === "string"
        ? parseInt(item.avgJobValueKobo, 10)
        : item.avgJobValueKobo;
  } else if (item.avgJobValue !== undefined) {
    avgJobValueKobo =
      typeof item.avgJobValue === "string"
        ? parseInt(item.avgJobValue, 10)
        : item.avgJobValue;
  }
  if (isNaN(avgJobValueKobo)) avgJobValueKobo = 0;

  // Jobs per worker
  const jobsPerWorker =
    activeWorkers > 0 ? parseFloat((jobs30d / activeWorkers).toFixed(1)) : 0;

  // Commission description
  let commissionOverride = "Standard 10%";
  if (item.commissionRule?.basisPoints) {
    commissionOverride = `${item.commissionRule.basisPoints / 100}% Category Override`;
  }

  return {
    id: item.id,
    name: item.name,
    subcategories: subcategoryNames.length > 0 ? subcategoryNames : [item.name],
    subcategoryDetails,
    warrantyDays: item.warrantyDays ?? 14,
    activeWorkers,
    jobs30d,
    demand,
    avgJobValueKobo,
    jobsPerWorker,
    status,
    commissionOverride,
    verificationRequirements: item.verificationRequirements || ["NIN slip", "Trade test certificate"],
    deactivationReason: item.deactivationReason,
  };
}

// ============================================================================
// API Client Methods
// ============================================================================

/**
 * 1. List trades with subcategories & metrics
 * GET /api/v1/admin/trades?q=&status=ACTIVE|INACTIVE&limit=&cursor=
 */
export async function getAdminTradesApi(
  params?: GetAdminTradesParams
): Promise<BackendTradesListResponse> {
  const queryParams: Record<string, string | number> = {};
  if (params?.q) queryParams.q = params.q.trim();
  if (params?.status) queryParams.status = params.status;
  if (params?.limit) queryParams.limit = params.limit;
  if (params?.cursor) queryParams.cursor = params.cursor;

  const res = await apiClient.get<BackendTradesListResponse | BackendTradeItem[]>("/admin/trades", {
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
 * 2. Get trade detail by ID
 * GET /api/v1/admin/trades/{tradeId}
 */
export async function getAdminTradeDetailApi(tradeId: string): Promise<BackendTradeItem> {
  return apiClient.get<BackendTradeItem>(`/admin/trades/${encodeURIComponent(tradeId)}`);
}

/**
 * 3. Export trades as CSV
 * GET /api/v1/admin/trades/export
 */
export async function exportAdminTradesCsvApi(): Promise<Blob> {
  return apiClient.get<Blob>("/admin/trades/export", {
    responseType: "blob",
  });
}

/**
 * 4. Create or update trade basic info
 * POST /api/v1/admin/trades
 */
export async function createOrUpdateTradeApi(
  payload: CreateTradePayload
): Promise<BackendTradeItem> {
  return apiClient.post<BackendTradeItem>("/admin/trades", payload);
}

/**
 * 5. Replaces trade configuration and subcategory list
 * PATCH /api/v1/admin/trades/{tradeId}/config
 */
export async function patchTradeConfigApi(
  tradeId: string,
  payload: PatchTradeConfigPayload
): Promise<BackendTradeItem> {
  return apiClient.patch<BackendTradeItem>(
    `/admin/trades/${encodeURIComponent(tradeId)}/config`,
    payload
  );
}

/**
 * 6. Create or update a subcategory standalone
 * POST /api/v1/admin/services
 */
export async function createOrUpdateServiceApi(payload: {
  id?: string;
  tradeId: string;
  name: string;
  slug: string;
  description?: string;
  active?: boolean;
}): Promise<BackendServiceItem> {
  return apiClient.post<BackendServiceItem>("/admin/services", payload);
}
