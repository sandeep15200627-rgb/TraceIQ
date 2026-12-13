const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api/v1";
let accessToken = sessionStorage.getItem("traceiq_access_token");

export function setAccessToken(value: string | null) {
  accessToken = value;
  if (value) sessionStorage.setItem("traceiq_access_token", value);
  else sessionStorage.removeItem("traceiq_access_token");
}

export function hasAccessToken() { return Boolean(accessToken); }

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError("Cannot reach the TraceIQ API. Check that the backend is running.", 0);
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null) as { detail?: unknown } | null;
  if (!response.ok) {
    const message = typeof data?.detail === "string" ? data.detail : `Request failed (${response.status})`;
    throw new ApiError(message, response.status);
  }
  return data as T;
}

export const json = (value: unknown): string => JSON.stringify(value);

