import { apiClient } from "./client";
import {
  HelpArticle,
  SupportCase,
  CreateSupportCaseRequest,
  SupportCaseMessage,
} from "@/types/customer";

/**
 * Fetch help center articles and FAQs
 */
export async function getHelpArticlesApi(): Promise<HelpArticle[]> {
  return apiClient.get<HelpArticle[]>("/help");
}

/**
 * Get all support cases (disputes, warranty claims, safety reports)
 */
export async function getSupportCasesApi(): Promise<SupportCase[]> {
  return apiClient.get<SupportCase[]>("/support/cases");
}

/**
 * File a new support case (warranty claim, dispute, or safety report)
 */
export async function createSupportCaseApi(
  payload: CreateSupportCaseRequest
): Promise<SupportCase> {
  const { subject: _subject, ...rest } = payload;
  const body = {
    ...rest,
    kind: rest.kind ?? "SUPPORT",
  };
  return apiClient.post<SupportCase>("/support/cases", body);
}

/**
 * Get full case details by ID
 */
export async function getSupportCaseByIdApi(id: string): Promise<SupportCase> {
  return apiClient.get<SupportCase>(`/support/cases/${id}`);
}

/**
 * Send a message or reply on an active support case
 */
export async function sendSupportCaseMessageApi(
  caseId: string,
  text: string,
  mediaIds?: string[]
): Promise<SupportCaseMessage> {
  return apiClient.post<SupportCaseMessage>(`/support/cases/${caseId}/messages`, {
    text,
    mediaIds: mediaIds ?? [],
  });
}

/**
 * Load the message history of a support case
 */
export async function getSupportCaseMessagesApi(
  caseId: string,
  params?: { cursor?: string; limit?: number }
): Promise<SupportCaseMessage[]> {
  return apiClient.get<SupportCaseMessage[]>(`/support/cases/${caseId}/messages`, {
    params,
  });
}

/**
 * Mark a support case conversation as read
 */
export async function markSupportCaseReadApi(
  caseId: string
): Promise<{ message?: string }> {
  return apiClient.post<{ message?: string }>(`/support/cases/${caseId}/read`, {});
}

/**
 * Open or resume the private BlueFixx live support conversation
 */
export async function openSupportChatApi(): Promise<{
  id: string;
  conversationId?: string;
  status?: string;
}> {
  return apiClient.post<{ id: string; conversationId?: string; status?: string }>(
    "/support/chat",
    {}
  );
}

/**
 * List support chat conversations
 */
export async function getSupportConversationsApi(): Promise<unknown[]> {
  return apiClient.get<unknown[]>("/support/conversations");
}

export interface SafetyLocationShare {
  id: string;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  contactName?: string;
  contactPhone?: string;
  latitude: number;
  longitude: number;
  active: boolean;
  expiresAt: string;
  createdAt?: string;
}

/**
 * Start a live safety location share with a trusted contact
 */
export async function createSafetyLocationShareApi(payload: {
  contactName?: string;
  contactPhone?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  contextType?: "BOOKING" | "TRAINING" | "GENERAL";
  contextId?: string;
  durationMinutes?: number;
  expiresInMinutes?: number;
}): Promise<SafetyLocationShare> {
  const body = {
    latitude: payload.latitude,
    longitude: payload.longitude,
    ...(payload.accuracyMeters !== undefined ? { accuracyMeters: payload.accuracyMeters } : {}),
    ...(payload.contextType ? { contextType: payload.contextType } : {}),
    ...(payload.contextId ? { contextId: payload.contextId } : {}),
    ...(payload.emergencyContactName ?? payload.contactName
      ? { emergencyContactName: payload.emergencyContactName ?? payload.contactName }
      : {}),
    ...(payload.emergencyContactPhone ?? payload.contactPhone
      ? { emergencyContactPhone: payload.emergencyContactPhone ?? payload.contactPhone }
      : {}),
    ...(payload.expiresInMinutes !== undefined || payload.durationMinutes !== undefined
      ? { expiresInMinutes: payload.expiresInMinutes ?? payload.durationMinutes }
      : {}),
  };
  return apiClient.post<SafetyLocationShare>("/safety/location-shares", body);
}

/**
 * List active safety location shares
 */
export async function getSafetyLocationSharesApi(): Promise<SafetyLocationShare[]> {
  const data = await apiClient.get<SafetyLocationShare[] | { items: SafetyLocationShare[] }>(
    "/safety/location-shares"
  );
  return Array.isArray(data) ? data : data?.items ?? [];
}

/**
 * Update GPS coordinates on an active safety location share
 */
export async function updateSafetyLocationShareApi(
  shareId: string,
  payload: { latitude: number; longitude: number }
): Promise<SafetyLocationShare> {
  return apiClient.patch<SafetyLocationShare>(`/safety/location-shares/${shareId}`, payload);
}

/**
 * Stop an active safety location share
 */
export async function stopSafetyLocationShareApi(shareId: string): Promise<{ active: boolean }> {
  return apiClient.delete<{ active: boolean }>(`/safety/location-shares/${shareId}`);
}
