import axios, {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";
import { ApiErrorEnvelope } from "@/types/api";

const rawBaseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const cleanBaseUrl = rawBaseUrl.replace(/\/+$/, "");
const BASE_URL = cleanBaseUrl.endsWith("/api/v1") ? cleanBaseUrl : `${cleanBaseUrl}/api/v1`;

// ── In-Memory Access Token Store ──────────────────────────────
let inMemoryAccessToken: string | null = null;
let onAuthFailureCallback: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  inMemoryAccessToken = token;
  // Never persist JWTs in web storage; clean up any legacy keys if present.
  if (typeof window !== "undefined") {
    sessionStorage.removeItem("bluefixx_access_token");
    localStorage.removeItem("bluefixx_access_token");
  }
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setOnAuthFailure(callback: () => void) {
  onAuthFailureCallback = callback;
}

// ── Shared Refresh (single-flight) ────────────────────────────
export interface RefreshSessionResponse {
  accessToken: string;
  tokenType?: string;
  expiresIn?: number;
}

let inflightRefresh: Promise<RefreshSessionResponse> | null = null;

/**
 * Refresh the access token exactly once across the whole app.
 *
 * Refresh tokens are single-use with replay revocation on the backend, so two
 * concurrent `/auth/refresh` calls would rotate the token twice and the loser
 * would receive `401 REFRESH_INVALID`. Both the response interceptor and the
 * AuthProvider bootstrap refresh MUST go through this single in-flight promise.
 */
export function refreshAccessToken(): Promise<RefreshSessionResponse> {
  if (!inflightRefresh) {
    inflightRefresh = axios
      .post<RefreshSessionResponse>(
        `${BASE_URL}/auth/refresh`,
        {},
        {
          timeout: 15000,
          withCredentials: true,
          headers: {
            "X-Requested-With": "XMLHttpRequest",
          },
        }
      )
      .then((response) => {
        if (response.data?.accessToken) {
          setAccessToken(response.data.accessToken);
        }
        return response.data;
      })
      .finally(() => {
        inflightRefresh = null;
      });
  }
  return inflightRefresh;
}

// ── Custom ApiError Class ─────────────────────────────────────
export class ApiError extends Error {
  public code: string;
  public status: number;
  public details?: unknown;

  constructor(message: string, status: number, code: string = "UNKNOWN_ERROR", details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// ── Refresh Queue Management ──────────────────────────────────
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

function processQueue(error: unknown, token: string | null = null) {
  failedQueue.forEach((promise) => {
    if (token) {
      promise.resolve(token);
    } else {
      promise.reject(error);
    }
  });
  failedQueue = [];
}

// ── Axios Instance ────────────────────────────────────────────
export const axiosInstance: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  withCredentials: true, // Send HttpOnly refresh cookies automatically
  headers: {
    "Content-Type": "application/json",
    "X-Requested-With": "XMLHttpRequest",
  },
});

// Request Interceptor: Attach Bearer token
axiosInstance.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAccessToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: 401 Token Refresh & Error Normalization
axiosInstance.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

    // Check if error response is 401 and request hasn't been retried yet
    const is401 = error.response?.status === 401;
    const url = originalRequest?.url || "";
    const isAuthRoute =
      url.includes("/auth/login") ||
      url.includes("/auth/refresh") ||
      url.includes("/auth/register") ||
      url.includes("/auth/logout") ||
      url.includes("/auth/google") ||
      url.includes("/auth/apple");

    if (is401 && !originalRequest._retry && !isAuthRoute) {
      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
            }
            return axiosInstance(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshResponse = await refreshAccessToken();

        const newAccessToken = refreshResponse.accessToken;
        processQueue(null, newAccessToken);

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        }

        return axiosInstance(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        setAccessToken(null);
        if (typeof window !== "undefined") {
          localStorage.removeItem("bluefixx_user");
          localStorage.removeItem("bluefixx_access_token");
          sessionStorage.removeItem("bluefixx_access_token");
        }
        if (onAuthFailureCallback) {
          onAuthFailureCallback();
        } else if (typeof window !== "undefined") {
          const path = window.location.pathname;
          const isPublicRoute =
            path === "/" ||
            path.startsWith("/login") ||
            path.startsWith("/register") ||
            path.startsWith("/signup") ||
            path.startsWith("/onboarding") ||
            path.startsWith("/forgot-password");
          if (!isPublicRoute) {
            window.location.href = "/login";
          }
        }
        return Promise.reject(normalizeError(refreshError));
      } finally {
        isRefreshing = false;
      }
    }

    if (is401 && !isAuthRoute) {
      setAccessToken(null);
      if (typeof window !== "undefined") {
        localStorage.removeItem("bluefixx_user");
        localStorage.removeItem("bluefixx_access_token");
        sessionStorage.removeItem("bluefixx_access_token");
      }
      if (onAuthFailureCallback) {
        onAuthFailureCallback();
      } else if (typeof window !== "undefined") {
        const path = window.location.pathname;
        const isPublicRoute =
          path === "/" ||
          path.startsWith("/login") ||
          path.startsWith("/register") ||
          path.startsWith("/signup") ||
          path.startsWith("/onboarding") ||
          path.startsWith("/forgot-password") ||
          path.startsWith("/ops") ||
          path.startsWith("/admin");
        if (!isPublicRoute) {
          window.location.href = "/login";
        }
      }
    }

    return Promise.reject(normalizeError(error));
  }
);

function normalizeError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status || 500;
    const data = error.response?.data as ApiErrorEnvelope | { message?: string; code?: string } | undefined;

    const code =
      (data as ApiErrorEnvelope)?.error?.code ||
      (data as { code?: string })?.code ||
      error.code ||
      "REQUEST_FAILED";

    const message =
      (data as ApiErrorEnvelope)?.error?.message ||
      (data as { message?: string })?.message ||
      error.message ||
      "An unexpected server error occurred.";

    const details = (data as ApiErrorEnvelope)?.error?.details;

    return new ApiError(message, status, code, details);
  }

  if (error instanceof ApiError) {
    return error;
  }

  return new ApiError(
    error instanceof Error ? error.message : "An unexpected error occurred.",
    500,
    "INTERNAL_ERROR"
  );
}

// ── Generic Typed Client Wrapper ──────────────────────────────
export const apiClient = {
  get: async <T>(url: string, config?: AxiosRequestConfig): Promise<T> => {
    const res = await axiosInstance.get<T>(url, config);
    return res.data;
  },

  post: async <T, B = unknown>(url: string, data?: B, config?: AxiosRequestConfig): Promise<T> => {
    const res = await axiosInstance.post<T>(url, data, config);
    return res.data;
  },

  patch: async <T, B = unknown>(url: string, data?: B, config?: AxiosRequestConfig): Promise<T> => {
    const res = await axiosInstance.patch<T>(url, data, config);
    return res.data;
  },

  put: async <T, B = unknown>(url: string, data?: B, config?: AxiosRequestConfig): Promise<T> => {
    const res = await axiosInstance.put<T>(url, data, config);
    return res.data;
  },

  delete: async <T>(url: string, config?: AxiosRequestConfig): Promise<T> => {
    const res = await axiosInstance.delete<T>(url, config);
    return res.data;
  },
};
