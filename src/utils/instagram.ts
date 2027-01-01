/**
 * Instagram connection helpers (client side).
 * The access token is kept only in this device's localStorage; the server
 * never stores it.
 */
export interface InstagramConnection {
  token: string;
  userId: string;
  username: string;
  expiresAt: number;
}

export const IG_STORAGE_KEY = "roshni_ig_v1";

export function readInstagramConnection(): InstagramConnection | null {
  try {
    const raw = localStorage.getItem(IG_STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<InstagramConnection>;
    if (!data || typeof data.token !== "string" || !data.token) return null;
    return {
      token: data.token,
      userId: typeof data.userId === "string" ? data.userId : "",
      username: typeof data.username === "string" ? data.username : "",
      expiresAt: typeof data.expiresAt === "number" ? data.expiresAt : 0,
    };
  } catch {
    return null;
  }
}

export function saveInstagramConnection(connection: InstagramConnection): void {
  try {
    localStorage.setItem(IG_STORAGE_KEY, JSON.stringify(connection));
  } catch {
    // Ignore storage errors.
  }
}

export function clearInstagramConnection(): void {
  try {
    localStorage.removeItem(IG_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export interface InstagramAppCredentials {
  appId: string;
  appSecret: string;
}

export const IG_APP_STORAGE_KEY = "roshni_ig_app_v1";

export function readInstagramAppCredentials(): InstagramAppCredentials | null {
  try {
    const raw = localStorage.getItem(IG_APP_STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<InstagramAppCredentials>;
    if (!data || typeof data.appId !== "string" || typeof data.appSecret !== "string") return null;
    if (!data.appId.trim() || !data.appSecret.trim()) return null;
    return { appId: data.appId.trim(), appSecret: data.appSecret.trim() };
  } catch {
    return null;
  }
}

export function saveInstagramAppCredentials(credentials: InstagramAppCredentials): void {
  try {
    localStorage.setItem(
      IG_APP_STORAGE_KEY,
      JSON.stringify({
        appId: credentials.appId.trim(),
        appSecret: credentials.appSecret.trim(),
      }),
    );
  } catch {
    // Ignore storage errors.
  }
}

export function clearInstagramAppCredentials(): void {
  try {
    localStorage.removeItem(IG_APP_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export type InstagramHashResult =
  | { status: "connected"; connection: InstagramConnection }
  | { status: "error"; message: string }
  | null;

/**
 * Reads the OAuth result that the server puts in the URL hash
 * (#instagram=connected&ig_token=...), saves the token, and cleans the URL.
 */
export function consumeInstagramHash(): InstagramHashResult {
  if (typeof window === "undefined") return null;
  const rawHash = window.location.hash.replace(/^#/, "");
  if (!rawHash || !/(^|&)instagram=/.test(rawHash)) return null;
  const params = new URLSearchParams(rawHash);
  const status = params.get("instagram");
  const result: InstagramHashResult =
    status === "connected" && params.get("ig_token")
      ? {
          status: "connected",
          connection: {
            token: String(params.get("ig_token")),
            userId: String(params.get("ig_user_id") || ""),
            username: String(params.get("ig_username") || ""),
            expiresAt: Number(params.get("ig_expires") || 0),
          },
        }
      : {
          status: "error",
          message: params.get("message") || "Instagram connect failed. Please try again.",
        };
  if (result?.status === "connected") saveInstagramConnection(result.connection);
  try {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  } catch {
    // Ignore history errors.
  }
  return result;
}

/**
 * Converts any picked image into a JPEG blob that fits Instagram feed limits:
 * aspect ratio between 4:5 and 1.91:1, max width 1440 px, white background.
 */
export function prepareInstagramPhoto(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const sw = img.naturalWidth;
        const sh = img.naturalHeight;
        if (!sw || !sh) throw new Error("Could not read this image.");
        const minRatio = 4 / 5;
        const maxRatio = 1.91;
        let cropW = sw;
        let cropH = sh;
        const ratio = sw / sh;
        if (ratio > maxRatio) cropW = Math.round(sh * maxRatio);
        else if (ratio < minRatio) cropH = Math.round(sw / minRatio);
        const sx = Math.round((sw - cropW) / 2);
        const sy = Math.round((sh - cropH) / 2);
        const scale = Math.min(1, 1440 / cropW);
        const outW = Math.max(1, Math.round(cropW * scale));
        const outH = Math.max(1, Math.round(cropH * scale));
        const canvas = document.createElement("canvas");
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Could not prepare this image.");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, outW, outH);
        ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, outW, outH);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              reject(new Error("Could not convert this image to JPEG."));
              return;
            }
            if (blob.size > 8 * 1024 * 1024) {
              reject(new Error("Image is larger than 8 MB after conversion. Pick a smaller photo."));
              return;
            }
            resolve(blob);
          },
          "image/jpeg",
          0.92,
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err instanceof Error ? err : new Error("Could not prepare this image."));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not open this image file."));
    };
    img.src = objectUrl;
  });
}
