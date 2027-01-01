import { useEffect, useState, type FormEvent } from "react";
import { KeyRound, Save, Trash2, X } from "lucide-react";
import {
  clearInstagramAppCredentials,
  readInstagramAppCredentials,
  saveInstagramAppCredentials,
} from "../utils/instagram";
import { clearYoutubeApiKey, readYoutubeApiKey, saveYoutubeApiKey } from "../utils/youtube";

interface ApiSettingsModalProps {
  open: boolean;
  onClose: () => void;
  onShowToast: (message: string) => void;
}

export function ApiSettingsModal({ open, onClose, onShowToast }: ApiSettingsModalProps) {
  const [igAppId, setIgAppId] = useState("");
  const [igAppSecret, setIgAppSecret] = useState("");
  const [igError, setIgError] = useState<string | null>(null);
  const [ytKey, setYtKey] = useState("");
  const [ytError, setYtError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const ig = readInstagramAppCredentials();
    setIgAppId(ig?.appId || "");
    setIgAppSecret(ig?.appSecret || "");
    setYtKey(readYoutubeApiKey());
    setIgError(null);
    setYtError(null);
  }, [open]);

  if (!open) return null;

  const notifyChanged = () => {
    try {
      window.dispatchEvent(new Event("roshni-settings-updated"));
    } catch {
      // Ignore event errors.
    }
  };

  const handleSaveInstagram = (event: FormEvent) => {
    event.preventDefault();
    const appId = igAppId.trim();
    const appSecret = igAppSecret.trim();
    if (!appId || !appSecret) {
      setIgError("App ID aur App Secret dono chahiye.");
      return;
    }
    if (!/^[0-9]{10,20}$/.test(appId)) {
      setIgError("App ID sirf digits ka number hota hai (Meta app settings se copy karo).");
      return;
    }
    saveInstagramAppCredentials({ appId, appSecret });
    setIgError(null);
    notifyChanged();
    onShowToast("Instagram API keys saved on this device");
  };

  const handleRemoveInstagram = () => {
    clearInstagramAppCredentials();
    setIgAppId("");
    setIgAppSecret("");
    setIgError(null);
    notifyChanged();
    onShowToast("Instagram API keys removed");
  };

  const handleSaveYoutube = (event: FormEvent) => {
    event.preventDefault();
    const key = ytKey.trim();
    if (!key) {
      setYtError("YouTube API key paste karo.");
      return;
    }
    saveYoutubeApiKey(key);
    setYtError(null);
    notifyChanged();
    onShowToast("YouTube API key saved on this device");
  };

  const handleRemoveYoutube = () => {
    clearYoutubeApiKey();
    setYtKey("");
    setYtError(null);
    notifyChanged();
    onShowToast("YouTube API key removed");
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#16131a]/45 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="API Settings"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="studio-card w-full max-w-lg p-5 md:p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#c83254]" />
            <h2 className="font-display text-xl font-semibold text-[#16131a]">API Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close API Settings"
            className="studio-btn-ghost grid place-items-center w-8 h-8 rounded-full cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-[#615c69] leading-relaxed">
          Keys sirf is device me save hoti hain. Internet par kabhi share mat karo.
        </p>

        <form onSubmit={handleSaveInstagram} className="rounded-2xl border border-[#16131a]/8 bg-white/75 p-4 space-y-3">
          <p className="text-sm font-semibold text-[#16131a]">Instagram auto-publish</p>
          <p className="text-xs text-[#615c69] leading-relaxed">
            Meta app ki App ID aur App Secret. Redirect URI:{" "}
            <code className="break-all">https://roshni-studio-api.onrender.com/api/instagram/oauth/callback</code>
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#8b8592] mb-1.5">
                App ID
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={igAppId}
                onChange={(e) => setIgAppId(e.target.value)}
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
                value={igAppSecret}
                onChange={(e) => setIgAppSecret(e.target.value)}
                placeholder="Meta app secret"
                autoComplete="off"
                className="studio-field w-full rounded-xl px-4 py-3 text-sm text-[#16131a]"
              />
            </div>
          </div>
          {igError && <p className="text-xs font-medium text-red-700">{igError}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="studio-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save Instagram Keys
            </button>
            <button
              type="button"
              onClick={handleRemoveInstagram}
              className="studio-btn-ghost inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove
            </button>
          </div>
        </form>

        <form onSubmit={handleSaveYoutube} className="rounded-2xl border border-[#16131a]/8 bg-white/75 p-4 space-y-3">
          <p className="text-sm font-semibold text-[#16131a]">YouTube viral video search</p>
          <p className="text-xs text-[#615c69] leading-relaxed">
            YouTube Data API v3 key. Google Cloud Console → APIs &amp; Services → Enable "YouTube Data
            API" → Credentials → Create API key. Isse research me is niche ke real popular
            videos/Shorts (views, link) aayenge.
          </p>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#8b8592] mb-1.5">
              YouTube API Key
            </label>
            <input
              type="password"
              value={ytKey}
              onChange={(e) => setYtKey(e.target.value)}
              placeholder="AIza..."
              autoComplete="off"
              className="studio-field w-full rounded-xl px-4 py-3 text-sm text-[#16131a]"
            />
          </div>
          {ytError && <p className="text-xs font-medium text-red-700">{ytError}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="studio-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save YouTube Key
            </button>
            <button
              type="button"
              onClick={handleRemoveYoutube}
              className="studio-btn-ghost inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
