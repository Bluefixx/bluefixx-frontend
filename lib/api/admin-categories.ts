import { apiClient } from "./client";
import {
  AdminService,
  AdminServiceQuestion,
  AdminServiceSubcategory,
  AdminTradeCategory,
} from "@/features/admin/types";

// ============================================================================
// Backend Contracts (Admin Trades, Services, Subcategories & Questions)
// ============================================================================

export interface BackendServiceSubcategoryItem {
  id?: string;
  name: string;
  slug?: string;
  description?: string;
  position?: number;
  rank?: number;
  active?: boolean;
}

export interface BackendServiceQuestionItem {
  id?: string;
  question: string;
  type: "BOOLEAN" | "TEXT" | "SELECT";
  options?: string[];
  required?: boolean;
  position?: number;
  active?: boolean;
}

export interface BackendServiceItem {
  id?: string;
  tradeId?: string;
  name: string;
  slug: string;
  description?: string;
  active?: boolean;
  position?: number;
  rank?: number;
  startingPriceKobo?: number;
  subcategories?: BackendServiceSubcategoryItem[];
  questions?: BackendServiceQuestionItem[];
}

export interface BackendTradeItem {
  id: string;
  name: string;
  category?: string;
  active?: boolean;
  status?: "ACTIVE" | "INACTIVE" | "Active" | "Inactive";
  warrantyDays?: number;
  verificationRequirements?: string[];
  /** Legacy shape: a flat subcategory list or names. */
  subcategories?: BackendServiceSubcategoryItem[] | string[];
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
  subcategories?: Array<{
    id?: string;
    name: string;
    slug: string;
    description?: string;
    position?: number;
    active?: boolean;
  }>;
}

export interface SaveServicePayload {
  id?: string;
  tradeId: string;
  name: string;
  slug: string;
  description?: string;
  active?: boolean;
  position?: number;
  startingPriceKobo?: number;
}

export interface ServiceSubcategoryPayload {
  id?: string;
  name: string;
  slug: string;
  description?: string;
  position: number;
  active: boolean;
}

export interface ServiceQuestionPayload {
  id?: string;
  question: string;
  type: "BOOLEAN" | "TEXT" | "SELECT";
  options: string[];
  required: boolean;
  position: number;
  active: boolean;
}

// ============================================================================
// Helpers
// ============================================================================

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function normalisePosition(raw: number | undefined, fallback: number): number {
  return typeof raw === "number" && !Number.isNaN(raw) ? raw : fallback;
}

function unwrapService(
  response: BackendServiceItem | { service?: BackendServiceItem; item?: BackendServiceItem }
): BackendServiceItem {
  if ("service" in response && response.service) return response.service;
  if ("item" in response && response.item) return response.item;
  return response as BackendServiceItem;
}

function unwrapTrade(
  response: BackendTradeItem | { trade?: BackendTradeItem; item?: BackendTradeItem }
): BackendTradeItem {
  if ("trade" in response && response.trade) return response.trade;
  if ("item" in response && response.item) return response.item;
  return response as BackendTradeItem;
}

export function mapBackendServiceToAdminService(
  item: BackendServiceItem,
  fallbackPosition = 1
): AdminService {
  const hasDetails = item.subcategories !== undefined || item.questions !== undefined;

  const subcategories: AdminServiceSubcategory[] = (item.subcategories || [])
    .map((sub, index) => ({
      id: sub.id,
      name: sub.name,
      slug: sub.slug || slugify(sub.name),
      description: sub.description,
      position: normalisePosition(sub.position ?? sub.rank, index + 1),
      active: sub.active !== false,
    }))
    .sort((a, b) => a.position - b.position);

  const questions: AdminServiceQuestion[] = (item.questions || [])
    .map((question, index) => ({
      id: question.id,
      question: question.question,
      type: question.type || "TEXT",
      options: question.options ?? [],
      required: question.required ?? false,
      position: normalisePosition(question.position, index + 1),
      active: question.active !== false,
    }))
    .sort((a, b) => a.position - b.position);

  return {
    id: item.id,
    tradeId: item.tradeId,
    name: item.name,
    slug: item.slug || slugify(item.name),
    description: item.description,
    position: normalisePosition(item.position ?? item.rank, fallbackPosition),
    active: item.active !== false,
    startingPriceKobo: item.startingPriceKobo,
    hasDetails,
    subcategories,
    questions,
  };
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

  // Normalize Services. The API may expose the hierarchy as `services`; older
  // responses used a flat `subcategories` list, so synthesize one service.
  let services: AdminService[] = (item.services || []).map((service, index) =>
    mapBackendServiceToAdminService(service, index + 1)
  );

  if (services.length === 0 && Array.isArray(item.subcategories) && item.subcategories.length > 0) {
    const legacySubcategories: BackendServiceSubcategoryItem[] = item.subcategories.map(
      (sub, index) =>
        typeof sub === "string"
          ? { name: sub, slug: slugify(sub), position: index + 1, active: true }
          : sub
    );

    services = [
      {
        name: item.name,
        slug: slugify(item.name),
        position: 1,
        active: true,
        hasDetails: true,
        subcategories: legacySubcategories.map((sub, index) => ({
          id: sub.id,
          name: sub.name,
          slug: sub.slug || slugify(sub.name),
          description: sub.description,
          position: normalisePosition(sub.position ?? sub.rank, index + 1),
          active: sub.active !== false,
        })),
        questions: [],
      },
    ];
  }

  services = services
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((service, index) => ({ ...service, position: index + 1 }));

  const serviceNames = services.filter((s) => s.active).map((s) => s.name);

  const activeWorkers = item.activeWorkers ?? item.activeWorkerCount ?? 0;
  const jobs30d = item.jobs30d ?? item.jobsLast30Days ?? 0;

  // Normalize Average Job Value (kobo)
  let avgJobValueKobo = 0;
  const rawAvg =
    (item as { averageJobValueKobo?: number }).averageJobValueKobo ??
    item.avgJobValueKobo ??
    item.avgJobValue;
  if (rawAvg !== undefined) {
    avgJobValueKobo = typeof rawAvg === "string" ? parseInt(rawAvg, 10) : rawAvg;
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
    services,
    serviceNames,
    warrantyDays: item.warrantyDays ?? 14,
    activeWorkers,
    jobs30d,
    demand,
    avgJobValueKobo,
    jobsPerWorker,
    status,
    commissionOverride,
    verificationRequirements: item.verificationRequirements || [
      "NIN slip",
      "Trade test certificate",
    ],
    deactivationReason: item.deactivationReason,
  };
}

// ============================================================================
// API Client Methods
// ============================================================================

/**
 * 1. List trades with services & metrics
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

  const res = await apiClient.get<BackendTradesListResponse | BackendTradeItem[]>(
    "/admin/trades",
    {
      params: queryParams,
    }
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
 * 2. Get trade detail by ID
 * GET /api/v1/admin/trades/{tradeId}
 */
export async function getAdminTradeDetailApi(tradeId: string): Promise<BackendTradeItem> {
  const res = await apiClient.get<
    BackendTradeItem | { trade?: BackendTradeItem; item?: BackendTradeItem }
  >(`/admin/trades/${encodeURIComponent(tradeId)}`);
  return unwrapTrade(res);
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
  const res = await apiClient.post<
    BackendTradeItem | { trade?: BackendTradeItem; item?: BackendTradeItem },
    CreateTradePayload
  >("/admin/trades", payload);
  return unwrapTrade(res);
}

/**
 * 5. Replaces trade configuration (legacy flat subcategory list)
 * PATCH /api/v1/admin/trades/{tradeId}/config
 */
export async function patchTradeConfigApi(
  tradeId: string,
  payload: PatchTradeConfigPayload
): Promise<BackendTradeItem> {
  const res = await apiClient.patch<
    BackendTradeItem | { trade?: BackendTradeItem; item?: BackendTradeItem },
    PatchTradeConfigPayload
  >(`/admin/trades/${encodeURIComponent(tradeId)}/config`, payload);
  return unwrapTrade(res);
}

/**
 * 6. Get a service (with subcategories & additional questions)
 * GET /api/v1/admin/services/{serviceId}
 */
export async function getAdminServiceDetailApi(serviceId: string): Promise<BackendServiceItem> {
  const res = await apiClient.get<
    BackendServiceItem | { service?: BackendServiceItem; item?: BackendServiceItem }
  >(`/admin/services/${encodeURIComponent(serviceId)}`);
  return unwrapService(res);
}

/**
 * 7. Create or update a service under a trade
 * POST /api/v1/admin/services
 */
export async function createOrUpdateServiceApi(
  payload: SaveServicePayload
): Promise<BackendServiceItem> {
  const res = await apiClient.post<
    BackendServiceItem | { service?: BackendServiceItem; item?: BackendServiceItem },
    SaveServicePayload
  >("/admin/services", payload);
  return unwrapService(res);
}

/**
 * 8. Replace a service's subcategories.
 * Omitted subcategories are deactivated by the backend.
 * PATCH /api/v1/admin/services/{serviceId}/subcategories
 */
export async function patchServiceSubcategoriesApi(
  serviceId: string,
  subcategories: ServiceSubcategoryPayload[]
): Promise<BackendServiceItem> {
  const res = await apiClient.patch<
    BackendServiceItem | { service?: BackendServiceItem; item?: BackendServiceItem },
    { subcategories: ServiceSubcategoryPayload[] }
  >(`/admin/services/${encodeURIComponent(serviceId)}/subcategories`, { subcategories });
  return unwrapService(res);
}

/**
 * 9. Replace a service's additional questions.
 * Omitted questions are deactivated by the backend.
 * PATCH /api/v1/admin/services/{serviceId}/questions
 */
export async function patchServiceQuestionsApi(
  serviceId: string,
  questions: ServiceQuestionPayload[]
): Promise<BackendServiceItem> {
  const res = await apiClient.patch<
    BackendServiceItem | { service?: BackendServiceItem; item?: BackendServiceItem },
    { questions: ServiceQuestionPayload[] }
  >(`/admin/services/${encodeURIComponent(serviceId)}/questions`, { questions });
  return unwrapService(res);
}
