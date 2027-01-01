export const YT_KEY_STORAGE_KEY = "roshni_yt_key_v1";

export function readYoutubeApiKey(): string {
  try {
    return (localStorage.getItem(YT_KEY_STORAGE_KEY) || "").trim();
  } catch {
    return "";
  }
}

export function saveYoutubeApiKey(key: string): void {
  try {
    const clean = key.trim();
    if (!clean) localStorage.removeItem(YT_KEY_STORAGE_KEY);
    else localStorage.setItem(YT_KEY_STORAGE_KEY, clean);
  } catch {
    // Ignore storage errors.
  }
}

export function clearYoutubeApiKey(): void {
  try {
    localStorage.removeItem(YT_KEY_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}
