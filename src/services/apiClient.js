const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api/v1").replace(/\/$/, "");
let refreshInFlight;

export class ApiError extends Error {
  constructor(message, status, issues = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.issues = Array.isArray(issues) ? issues : [];
  }
}

async function readResponse(response) {
  if (response.status === 204) return null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) return response.json();
  const text = await response.text();
  return text ? { error: text } : null;
}

async function send(path, { token, method, body, signal } = {}) {
  const headers = new Headers();
  if (body !== undefined) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(`${API_BASE_URL}${path}`, {
    method: method || "GET",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "include",
    signal,
  });
}

export async function apiRequest(path, options = {}) {
  let response = await send(path, options);
  if (response.status === 401 && options.token && !path.startsWith("/auth/")) {
    try {
      if (!refreshInFlight) {
        refreshInFlight = send("/auth/refresh", { method: "POST" })
          .then(async (refreshResponse) => refreshResponse.ok ? readResponse(refreshResponse) : null)
          .finally(() => { refreshInFlight = null; });
      }
      const refreshed = await refreshInFlight;
      if (refreshed?.accessToken) {
        options.onToken?.(refreshed.accessToken);
        response = await send(path, { ...options, token: refreshed.accessToken });
      }
    } catch {
      // The original API response below provides the useful error to the caller.
    }
  }
  const result = await readResponse(response);
  if (!response.ok) {
    throw new ApiError(result?.error || `Request failed (${response.status})`, response.status, result?.issues);
  }
  return result;
}

export function apiBaseUrl() {
  return API_BASE_URL;
}

export function formatApiError(error) {
  if (error instanceof ApiError && error.status === 401) {
    return "Your session expired. Sign in again to continue.";
  }
  if (error instanceof ApiError && error.status === 403) {
    return error.message || "This action is not allowed for this account.";
  }
  if (error instanceof ApiError && error.issues.length) {
    const details = error.issues
      .slice(0, 5)
      .map(({ path, message }) => `${String(path || "Request").replace(/^body\./, "").replace(/^body$/, "Request body")}: ${message}`)
      .join("; ");
    const more = error.issues.length > 5 ? `; and ${error.issues.length - 5} more` : "";
    return `${error.message}: ${details}${more}`;
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}
