import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  CalendarClock,
  Camera,
  CheckCircle2,
  ExternalLink,
  Film,
  Instagram,
  KeyRound,
  Link2,
  LogOut,
  RefreshCw,
  Save,
  Send,
  Settings2,
  Trash2,
} from "lucide-react";
import { apiFetch, readJson } from "../utils/api";
import {
  clearInstagramAppCredentials,
  clearInstagramConnection,
  prepareInstagramPhoto,
  readInstagramAppCredentials,
  readInstagramConnection,
  saveInstagramAppCredentials,
  type InstagramAppCredentials,
  type InstagramConnection,
} from "../utils/instagram";

interface InstagramDeskProps {
  defaultCaption: string;
  defaultBestTime?: string;
  onShowToast: (message: string) => void;
}

type PublishMode = "photo" | "reel";

type ScheduledJob = {
  id: string;
  publishAt: string;
  kind: PublishMode;
  caption: string;
  status: "scheduled" | "publishing" | "published" | "failed";
  result?: { id: string; permalink: string };
  error?: string;
  publishedAt?: string;
};

/** Next occurrence of the post's best time (e.g. "12:30 PM – 2:00 PM IST") as datetime-local value. */
function nextBestTimeValue(bestTime?: string): string {
  const toLocalInput = (d: Date) => {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  const match = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(bestTime || "");
  const now = new Date();
  if (match) {
    let hour = Number(match[1]) % 12;
    if (/pm/i.test(match[3])) hour += 12;
    const minute = Number(match[2] || 0);
    const candidate = new Date(now);
    candidate.setHours(hour, minute, 0, 0);
    if (candidate.getTime() <= now.getTime() + 5 * 60 * 1000) candidate.setDate(candidate.getDate() + 1);
    return toLocalInput(candidate);
  }
  return toLocalInput(new Date(now.getTime() + 60 * 60 * 1000));
}

export function InstagramDesk({ defaultCaption, defaultBestTime, onShowToast }: InstagramDeskProps) {
  const [connection, setConnection] = useState<InstagramConnection | null>(() =>
    readInstagramConnection(),
  );
  const [envConfigured, setEnvConfigured] = useState<boolean | null>(null);
  const [appCreds, setAppCreds] = useState<InstagramAppCredentials | null>(() =>
    readInstagramAppCredentials(),
  );
  const [showSetup, setShowSetup] = useState(false);
  const [setupAppId, setSetupAppId] = useState(() => readInstagramAppCredentials()?.appId || "");
  const [setupAppSecret, setSetupAppSecret] = useState(
    () => readInstagramAppCredentials()?.appSecret || "",
  );
  const [setupError, setSetupError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [mode, setMode] = useState<PublishMode>("photo");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [caption, setCaption] = useState(defaultCaption);
  const [altText, setAltText] = useState("");
  const [shareToFeed, setShareToFeed] = useState(true);
  const [stage, setStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ id: string; permalink: string } | null>(null);
  const [publishAt, setPublishAt] = useState(() => nextBestTimeValue(defaultBestTime));
  const [scheduledJobs, setScheduledJobs] = useState<ScheduledJob[]>([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const busy = stage !== null;

  useEffect(() => {
    let cancelled = false;
    apiFetch("/api/instagram/status")
      .then((res) => readJson(res).catch(() => ({})))
      .then((data) => {
        if (!cancelled) setEnvConfigured(Boolean(data?.configured));
      })
      .catch(() => {
        if (!cancelled) setEnvConfigured(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep in sync when keys are saved from the header API Settings modal.
  useEffect(() => {
    const syncCreds = () => {
      const creds = readInstagramAppCredentials();
      setAppCreds(creds);
      setSetupAppId(creds?.appId || "");
      setSetupAppSecret(creds?.appSecret || "");
    };
    window.addEventListener("roshni-settings-updated", syncCreds);
    return () => window.removeEventListener("roshni-settings-updated", syncCreds);
  }, []);

  // API is ready if the server has env keys or the user saved their own App ID/Secret here.
  const configured = envConfigured === true || Boolean(appCreds);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const expired =
    connection?.expiresAt ? connection.expiresAt > 0 && connection.expiresAt < Date.now() : false;

  const handleConnect = async () => {
    setError(null);
    if (!configured && !appCreds) {
      setShowSetup(true);
      setSetupError("Pehle App ID aur App Secret save karo, phir Connect dabao.");
      return;
    }
    setConnecting(true);
    try {
      const res = await apiFetch("/api/instagram/oauth/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appId: appCreds?.appId || "",
          appSecret: appCreds?.appSecret || "",
        }),
      });
      const data = await readJson(res, "Could not start Instagram login.");
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Could not start Instagram login.");
      }
      // Full page navigation is required because Instagram shows its own login page.
      window.location.href = String(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start Instagram login.");
      setConnecting(false);
    }
  };

  const handleSaveSetup = (event?: FormEvent) => {
    event?.preventDefault();
    const cleanId = setupAppId.trim();
    const cleanSecret = setupAppSecret.trim();
    if (!cleanId || !cleanSecret) {
      setSetupError("App ID aur App Secret dono chahiye.");
      return;
    }
    if (!/^[0-9]{10,20}$/.test(cleanId)) {
      setSetupError("App ID sirf digits ka number hota hai (Meta app settings se copy karo).");
      return;
    }
    const creds = { appId: cleanId, appSecret: cleanSecret };
    saveInstagramAppCredentials(creds);
    setAppCreds(creds);
    setSetupError(null);
    setShowSetup(false);
    onShowToast("Instagram API settings saved on this device");
  };

  const handleClearSetup = () => {
    clearInstagramAppCredentials();
    setAppCreds(null);
    setSetupAppId("");
    setSetupAppSecret("");
    setSetupError(null);
    onShowToast("Instagram API settings removed");
  };

  const handleDisconnect = () => {
    clearInstagramConnection();
    setConnection(null);
    setResult(null);
    onShowToast("Instagram disconnected");
  };

  const handlePickFile = (picked: File | null) => {
    setError(null);
    setResult(null);
    if (!picked) {
      setFile(null);
      return;
    }
    if (mode === "photo" && !picked.type.startsWith("image/")) {
      setError("Photo post ke liye ek image file choose karo (JPG/PNG).");
      return;
    }
    if (mode === "reel" && !/^video\/(mp4|quicktime)$/i.test(picked.type)) {
      setError("Reel ke liye MP4 ya MOV video choose karo.");
      return;
    }
    setFile(picked);
  };

  const handleSwitchMode = (next: PublishMode) => {
    setMode(next);
    setFile(null);
    setAltText("");
    setError(null);
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const validateComposer = () => {
    if (!connection?.token) {
      setError("Pehle Instagram account connect karo.");
      return false;
    }
    if (!caption.trim()) {
      setError("Caption likho ya 'Use today's caption' dabao.");
      return false;
    }
    return true;
  };

  const uploadMediaForPublish = async (): Promise<string> => {
    if (file) {
      let blob: Blob = file;
      let contentType = file.type;
      if (mode === "photo") {
        setStage("Preparing your photo (JPEG)...");
        blob = await prepareInstagramPhoto(file);
        contentType = "image/jpeg";
      }
      setStage("Uploading media...");
      const upRes = await apiFetch("/api/instagram/upload", {
        method: "POST",
        headers: { "Content-Type": contentType },
        body: blob,
      });
      const upData = await readJson(upRes, "Media upload failed. Try again.");
      if (!upRes.ok || !upData.url) {
        throw new Error(upData.error || "Media upload failed. Try again.");
      }
      return String(upData.url);
    }
    if (mode === "reel" && videoUrl.trim()) return videoUrl.trim();
    throw new Error(
      mode === "photo"
        ? "Photo choose karo jo post karni hai."
        : "Reel ke liye video file choose karo ya public video URL paste karo.",
    );
  };

  const handlePublish = async () => {
    setError(null);
    setResult(null);
    if (!validateComposer()) return;
    try {
      const mediaUrl = await uploadMediaForPublish();
      setStage(
        mode === "photo"
          ? "Publishing photo to Instagram..."
          : "Publishing Reel to Instagram (video processing can take a minute)...",
      );
      const pubRes = await apiFetch("/api/instagram/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: connection?.token,
          igUserId: connection?.userId || "",
          kind: mode,
          mediaUrl,
          caption: caption.trim(),
          altText: mode === "photo" ? altText.trim() : "",
          shareToFeed,
        }),
      });
      const pubData = await readJson(pubRes, "Instagram publish failed.");
      if (!pubRes.ok || pubData.error) {
        throw new Error(pubData.error || "Instagram publish failed.");
      }
      setResult({ id: String(pubData.id || ""), permalink: String(pubData.permalink || "") });
      onShowToast(mode === "photo" ? "Photo published to Instagram" : "Reel published to Instagram");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Instagram publish failed.");
    } finally {
      setStage(null);
    }
  };

  const loadScheduledJobs = async (token: string) => {
    if (!token) return;
    setJobsLoading(true);
    setJobsError(null);
    try {
      const res = await apiFetch("/api/instagram/schedules", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await readJson(res, "Scheduled posts load nahi hue.");
      if (!res.ok || data.error) throw new Error(data.error || "Scheduled posts load nahi hue.");
      setScheduledJobs(Array.isArray(data.jobs) ? data.jobs : []);
    } catch (err) {
      setJobsError(err instanceof Error ? err.message : "Scheduled posts load nahi hue.");
    } finally {
      setJobsLoading(false);
    }
  };

  const handleSchedule = async () => {
    setError(null);
    setResult(null);
    if (!validateComposer()) return;
    if (!publishAt) {
      setError("Schedule ke liye date aur time choose karo.");
      return;
    }
    const when = new Date(publishAt);
    if (Number.isNaN(when.getTime())) {
      setError("Schedule time sahi nahi hai.");
      return;
    }
    if (when.getTime() <= Date.now() + 60_000) {
      setError("Schedule ka time abhi se aage choose karo.");
      return;
    }
    try {
      const mediaUrl = await uploadMediaForPublish();
      setStage("Scheduling your post...");
      const res = await apiFetch("/api/instagram/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: connection?.token,
          igUserId: connection?.userId || "",
          kind: mode,
          mediaUrl,
          caption: caption.trim(),
          altText: mode === "photo" ? altText.trim() : "",
          shareToFeed,
          publishAt: when.toISOString(),
        }),
      });
      const data = await readJson(res, "Schedule nahi ho paaya.");
      if (!res.ok || data.error) throw new Error(data.error || "Schedule nahi ho paaya.");
      onShowToast(
        `Scheduled for ${when.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`,
      );
      if (connection?.token) await loadScheduledJobs(connection.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Schedule nahi ho paaya.");
    } finally {
      setStage(null);
    }
  };

  const handleCancelSchedule = async (id: string) => {
    if (!connection?.token) return;
    try {
      const res = await apiFetch(`/api/instagram/schedules/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${connection.token}` },
      });
      const data = await readJson(res, "Delete nahi hua.");
      if (!res.ok || data.error) throw new Error(data.error || "Delete nahi hua.");
      onShowToast("Scheduled post cancelled");
      await loadScheduledJobs(connection.token);
    } catch (err) {
      setJobsError(err instanceof Error ? err.message : "Delete nahi hua.");
    }
  };

  useEffect(() => {
    if (!connection?.token) {
      setScheduledJobs([]);
      return;
    }
    void loadScheduledJobs(connection.token);
    const timer = window.setInterval(() => {
      if (connection?.token) void loadScheduledJobs(connection.token);
    }, 60_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connection?.token]);

  return (
    <section className="space-y-6">
      <div className="studio-card p-6 md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="studio-eyebrow">Auto publish</p>
            <h1 className="font-display text-[30px] md:text-[36px] leading-[1.05] font-semibold tracking-[-0.03em] text-[#16131a]">
              Instagram Desk
            </h1>
            <p className="mt-2 text-sm text-[#615c69] max-w-[560px]">
              Apne Instagram Business/Creator account ko connect karo, photo ya Reel upload karo,
              aur caption ke saath seedha Instagram par publish karo.
            </p>
          </div>
          <span className="grid place-items-center w-11 h-11 rounded-2xl bg-gradient-to-br from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] text-white">
            <Instagram className="w-5 h-5" />
          </span>
        </div>

        <div className="mt-6 rounded-2xl border border-[#16131a]/8 bg-white/70 p-4 md:p-5">
          {connection ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid place-items-center w-10 h-10 rounded-full bg-[#16131a] text-white">
                  <Instagram className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#16131a]">
                    {connection.username ? `@${connection.username}` : "Instagram"} connected
                  </p>
                  <p className="text-xs text-[#615c69]">
                    {expired
                      ? "Token expired — reconnect karo."
                      : connection.expiresAt
                        ? `Token valid till ${new Date(connection.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
                        : "Account connected"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={handleConnect} className="studio-btn-ghost inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer">
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reconnect
                </button>
                <button type="button" onClick={handleDisconnect} className="studio-btn-ghost inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer">
                  <LogOut className="w-3.5 h-3.5" />
                  Disconnect
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#16131a]">Instagram account not connected</p>
                <p className="text-xs text-[#615c69] mt-1">
                  Connect karte hi login page khulega. Login ke baad account yahi jud jaayega.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSetup((prev) => !prev)}
                  className="studio-btn-ghost inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  API Settings
                </button>
                <button
                  type="button"
                  onClick={handleConnect}
                  disabled={connecting}
                  className="studio-btn-primary inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
                >
                  <Link2 className="w-4 h-4" />
                  {connecting ? "Opening login..." : "Connect Instagram"}
                </button>
              </div>
            </div>
          )}

          {connection && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setShowSetup((prev) => !prev)}
                className="studio-btn-ghost inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5" />
                API Settings
              </button>
            </div>
          )}

          {showSetup && (
            <form
              onSubmit={handleSaveSetup}
              className="mt-4 rounded-2xl border border-[#16131a]/10 bg-white/85 p-4 md:p-5 space-y-3"
            >
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#c83254]" />
                <p className="text-sm font-semibold text-[#16131a]">Instagram API Settings</p>
              </div>
              <p className="text-xs text-[#615c69] leading-relaxed">
                Meta app ki App ID aur App Secret yahan save karo. Ye sirf is device me rehti
                hai aur login ke waqt server ko bheji jaati hai. Server env keys ho to ye
                optional hai.
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#8b8592] mb-1.5">
                    App ID
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={setupAppId}
                    onChange={(e) => setSetupAppId(e.target.value)}
                    placeholder="123456789012345"
                    className="studio-field w-full rounded-xl px-4 py-3 text-sm text-[#16131a]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#8b8592] mb-1.5">
                    App Secret
                  </label>
                  <input
                    type="password"
                    value={setupAppSecret}
                    onChange={(e) => setSetupAppSecret(e.target.value)}
                    placeholder="Meta app secret"
                    autoComplete="off"
                    className="studio-field w-full rounded-xl px-4 py-3 text-sm text-[#16131a]"
                  />
                </div>
              </div>
              {setupError && <p className="text-xs font-medium text-red-700">{setupError}</p>}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  className="studio-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save API Settings
                </button>
                {appCreds && (
                  <button
                    type="button"
                    onClick={handleClearSetup}
                    className="studio-btn-ghost inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowSetup(false);
                    setSetupError(null);
                  }}
                  className="studio-btn-ghost inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </form>
          )}

          {configured === false && !showSetup && (
            <div className="mt-4 rounded-xl border border-amber-300/60 bg-amber-50/80 p-4 text-xs text-amber-900 leading-relaxed">
              <p className="font-semibold mb-1">Server par Instagram app setup baaki hai.</p>
              <ol className="list-decimal pl-4 space-y-1">
                <li>
                  developers.facebook.com → Create App → product "Instagram" (Business Login for
                  Instagram) add karo.
                </li>
                <li>
                  OAuth Redirect URI daalo: <code className="break-all">https://roshni-studio-api.onrender.com/api/instagram/oauth/callback</code>
                </li>
                <li>
                  App ID aur App Secret ko Render environment me <code>INSTAGRAM_APP_ID</code> aur{" "}
                  <code>INSTAGRAM_APP_SECRET</code> ke roop me save karo.
                </li>
                <li>
                  Apna Instagram account app me Instagram Tester ke roop me add karo aur invite
                  accept karo (Instagram app → Settings → Website permissions → Apps and websites).
                </li>
              </ol>
            </div>
          )}
        </div>
      </div>

      <div className="studio-card p-6 md:p-8 space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSwitchMode("photo")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold cursor-pointer transition-colors ${
              mode === "photo" ? "bg-[#16131a] text-white" : "bg-white/70 text-[#615c69] border border-[#16131a]/8"
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            Photo Post
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode("reel")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold cursor-pointer transition-colors ${
              mode === "reel" ? "bg-[#16131a] text-white" : "bg-white/70 text-[#615c69] border border-[#16131a]/8"
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            Reel
          </button>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-3">
            <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#8b8592]">
              {mode === "photo" ? "Photo file (JPG/PNG)" : "Reel video (MP4/MOV)"}
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept={mode === "photo" ? "image/*" : "video/mp4,video/quicktime"}
              onChange={(e) => handlePickFile(e.target.files?.[0] || null)}
              className="studio-field w-full rounded-xl px-4 py-3 text-sm text-[#16131a] file:mr-3 file:rounded-full file:border-0 file:bg-[#16131a] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
            />
            {mode === "photo" && previewUrl && (
              <img
                src={previewUrl}
                alt="Selected photo"
                className="w-full max-h-[320px] object-cover rounded-2xl border border-[#16131a]/8"
              />
            )}
            {mode === "reel" && file && (
              <p className="text-xs text-[#615c69] break-all">
                {file.name} · {(file.size / (1024 * 1024)).toFixed(1)} MB
              </p>
            )}
            {mode === "reel" && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#8b8592] mb-1.5">
                  Ya public video URL (MP4)
                </label>
                <input
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://.../reel.mp4"
                  className="studio-field w-full rounded-xl px-4 py-3 text-sm text-[#16131a]"
                />
                <p className="mt-1.5 text-[11px] text-[#8b8592]">
                  Video file choose karoge to URL ki zarurat nahi.
                </p>
              </div>
            )}
            {mode === "photo" && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#8b8592] mb-1.5">
                  Alt text (optional)
                </label>
                <input
                  type="text"
                  value={altText}
                  onChange={(e) => setAltText(e.target.value)}
                  placeholder="Photo me kya dikh raha hai"
                  className="studio-field w-full rounded-xl px-4 py-3 text-sm text-[#16131a]"
                />
              </div>
            )}
            {mode === "reel" && (
              <label className="flex items-center gap-2 text-sm text-[#16131a] cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareToFeed}
                  onChange={(e) => setShareToFeed(e.target.checked)}
                  className="accent-[#c83254]"
                />
                Feed par bhi dikhao (share to feed)
              </label>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#8b8592]">
                Caption
              </label>
              <button
                type="button"
                onClick={() => setCaption(defaultCaption)}
                className="text-xs font-semibold text-[#c83254] hover:underline cursor-pointer"
              >
                Use today's caption
              </button>
            </div>
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={9}
              maxLength={2200}
              placeholder="Apna caption yahan likho..."
              className="studio-field w-full rounded-xl px-4 py-3 text-sm text-[#16131a] leading-relaxed"
            />
            <p className="text-[11px] text-[#8b8592] text-right">{caption.length}/2200</p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-300/60 bg-red-50/80 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {result && (
          <div className="rounded-xl border border-emerald-300/60 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-900 flex flex-wrap items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Instagram par publish ho gaya.</span>
            {result.permalink && (
              <a
                href={result.permalink}
                target="_blank"
                rel="noreferrer"
                className="font-semibold underline inline-flex items-center gap-1"
              >
                Post kholo
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}

        <div className="rounded-2xl border border-[#16131a]/8 bg-white/60 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8b8592]">
              Best time par auto-schedule
            </label>
            <button
              type="button"
              onClick={() => setPublishAt(nextBestTimeValue(defaultBestTime))}
              className="text-xs font-semibold text-[#c83254] hover:underline cursor-pointer"
            >
              Best time bharo
            </button>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <input
              type="datetime-local"
              value={publishAt}
              onChange={(e) => setPublishAt(e.target.value)}
              className="studio-field rounded-xl px-4 py-2.5 text-sm text-[#16131a]"
            />
            <button
              type="button"
              onClick={handleSchedule}
              disabled={busy || !connection}
              className="studio-btn-ghost inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold disabled:opacity-60 cursor-pointer"
            >
              <CalendarClock className="w-4 h-4" />
              {mode === "photo" ? "Schedule Photo" : "Schedule Reel"}
            </button>
          </div>
          <p className="text-[11px] text-[#8b8592]">
            Server is time par khud publish karega — app band ho to bhi chalta rahega (server online hona
            chahiye).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handlePublish}
            disabled={busy || !connection}
            className="studio-btn-primary inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {busy ? stage : mode === "photo" ? "Publish Photo" : "Publish Reel"}
          </button>
          <span className="text-xs text-[#615c69]">
            Instagram Business/Creator account chahiye. Ek post ko publish hone me kuch seconds lagte hain.
          </span>
        </div>
      </div>

      {connection && (
        <div className="studio-card p-6 md:p-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="studio-eyebrow">Queue</p>
              <h2 className="font-display text-2xl font-semibold text-[#16131a]">Scheduled Posts</h2>
            </div>
            <button
              type="button"
              onClick={() => connection?.token && loadScheduledJobs(connection.token)}
              disabled={jobsLoading}
              className="studio-btn-ghost inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {jobsLoading ? "Loading..." : "Refresh"}
            </button>
          </div>
          {jobsError && <p className="text-xs font-medium text-red-700">{jobsError}</p>}
          {scheduledJobs.length === 0 && !jobsError && (
            <p className="text-sm text-[#615c69]">Abhi koi scheduled post nahi hai.</p>
          )}
          <div className="space-y-3">
            {scheduledJobs.map((job) => {
              const when = new Date(job.publishAt);
              const statusLabel: Record<ScheduledJob["status"], string> = {
                scheduled: "Scheduled",
                publishing: "Publishing...",
                published: "Published",
                failed: "Failed",
              };
              const statusClass: Record<ScheduledJob["status"], string> = {
                scheduled: "bg-[#fff3f5] text-[#8f1d3f] border-[#f1c7cf]",
                publishing: "bg-amber-50 text-amber-800 border-amber-200",
                published: "bg-emerald-50 text-emerald-800 border-emerald-200",
                failed: "bg-red-50 text-red-800 border-red-200",
              };
              return (
                <div
                  key={job.id}
                  className="rounded-2xl border border-[#16131a]/8 bg-white/70 p-4 flex flex-wrap items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-[#16131a]">
                      {job.kind === "photo" ? "Photo Post" : "Reel"} ·{" "}
                      {when.toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                    <p className="text-xs text-[#615c69] line-clamp-2 break-words">{job.caption}</p>
                    {job.error && <p className="text-xs text-red-700 break-words">{job.error}</p>}
                    {job.result?.permalink && (
                      <a
                        href={job.result.permalink}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-[#c83254] underline inline-flex items-center gap-1"
                      >
                        Post kholo
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[11px] font-semibold border rounded-full px-2.5 py-1 ${statusClass[job.status]}`}
                    >
                      {statusLabel[job.status]}
                    </span>
                    {job.status === "scheduled" && (
                      <button
                        type="button"
                        onClick={() => handleCancelSchedule(job.id)}
                        className="studio-btn-ghost inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
