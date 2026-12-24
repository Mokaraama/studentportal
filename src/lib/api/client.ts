"use client"

import { getAuthData } from "../auth/client"

type ApiError = { code: string; message: string; details?: unknown }
type ApiResponse<T = unknown> = { success: boolean; data?: T; error?: ApiError }

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  try {
    const { token } = getAuthData()
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(options.headers as Record<string, string>),
    }
    if (token) headers["Authorization"] = `Bearer ${token}`

    const res = await fetch(endpoint, { ...options, headers })
    const json = await res.json().catch(() => ({ success: false, error: { code: "INVALID_JSON", message: "Invalid JSON" } }))
    if (!res.ok) return json as ApiResponse<T>
    return json as ApiResponse<T>
  } catch (error) {
    return { success: false, error: { code: "REQUEST_FAILED", message: error instanceof Error ? error.message : "Request failed" } }
  }
}

export const apiClient = {
  get: <T = unknown>(endpoint: string, options: RequestInit = {}) => request<T>(endpoint, { ...options, method: "GET" }),
  post: <T = unknown>(endpoint: string, body: unknown, options: RequestInit = {}) => request<T>(endpoint, { ...options, method: "POST", body: JSON.stringify(body) }),
  put: <T = unknown>(endpoint: string, body: unknown, options: RequestInit = {}) => request<T>(endpoint, { ...options, method: "PUT", body: JSON.stringify(body) }),
  patch: <T = unknown>(endpoint: string, body: unknown, options: RequestInit = {}) => request<T>(endpoint, { ...options, method: "PATCH", body: JSON.stringify(body) }),
  delete: <T = unknown>(endpoint: string, options: RequestInit = {}) => request<T>(endpoint, { ...options, method: "DELETE" }),
}

export default apiClient