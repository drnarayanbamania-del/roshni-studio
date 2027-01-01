/**
 * Central API URL helper.
 * Web deployments default to same-origin /api.
 * Android builds should set VITE_API_BASE_URL to the HTTPS backend origin.
 */
const configuredBase = ((import.meta as any).env?.VITE_API_BASE_URL || "").trim();

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  if (!configuredBase) return normalizedPath;
  return `${configuredBase.replace(/\/+$/, "")}${normalizedPath}`;
}

export function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  return fetch(apiUrl(path), init);
}
