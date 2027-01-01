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

/**
 * Read a JSON body safely. Render can send an HTML error page (502/504/404)
 * when the free server is waking up or restarting. In that case we show a
 * clear message instead of "Unexpected token ... is not valid JSON".
 */
export async function readJson<T = any>(res: Response, fallbackMessage = "Server se sahi jawab nahi aaya."): Promise<T> {
  const raw = await res.text();
  try {
    return (raw ? JSON.parse(raw) : {}) as T;
  } catch {
    const hint =
      res.status >= 500
        ? "Server soya hua ho sakta hai ya restart ho raha hai. 30–60 second baad phir try karo."
        : res.status === 404
          ? "API address ya server version sahi nahi hai."
          : "Server ne JSON ke bajaye kuch aur bheja.";
    throw new Error(`${fallbackMessage} (HTTP ${res.status}) ${hint}`.trim());
  }
}
