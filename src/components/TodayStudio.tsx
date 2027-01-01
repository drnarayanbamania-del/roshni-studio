import { useEffect, useState } from "react";
import {
  Bookmark,
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  ImagePlus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";
import {
  FORMATS,
  LANGUAGES,
  MOODS,
  NICHES,
  PHOTO_LIST,
  STARTER_PHOTOS,
  getTodayDisplayLabel,
} from "../data/studioData";
import type {
  DailyPost,
  LanguageOption,
  PhotoKey,
  PostFormat,
  ReferenceImagePayload,
  TrendSource,
} from "../types";
import { prepareReferenceImage } from "../utils/imageUtils";
import { ResilientImage } from "./ResilientImage";

interface TodayStudioProps {
  post: DailyPost;
  isSaved: boolean;
  isGenerating: boolean;
  generationStage: string | null;
  isCheckingTrends: boolean;
  liveTrendPreview: {
    brief: string;
    news?: string;
    githubTrends?: string;
    youtubeTrends?: string;
    youtubeNotice?: string;
    sources: TrendSource[];
    checkedAt: string;
  } | null;
  discoveredIdeas: {
    niches: Array<{ name: string; audience: string; gap: string; competition: string; opportunity: string }>;
    ideas: Array<{ title: string; format: string; hook: string; visualConcept: string; captionAngle: string; audienceTrigger: string; researchConnection: string; evidenceLabel: string }>;
    originalityNote: string;
    research: {
      brief: string;
      news?: string;
      githubTrends?: string;
      youtubeTrends?: string;
      youtubeNotice?: string;
      sources: TrendSource[];
      checkedAt: string;
    };
  } | null;
  isDiscoveringIdeas: boolean;
  onDiscoverIdeas: (params: { niche: string; language: LanguageOption; format: PostFormat; customTopic: string }) => void;
  referenceImage: ReferenceImagePayload | null;
  errorMessage: string | null;
  onDismissError: () => void;
  noticeMessage: string | null;
  onDismissNotice: () => void;
  onSetReferenceImage: (ref: ReferenceImagePayload | null) => void;
  onCheckTrends: (params: {
    niche: string;
    language: LanguageOption;
    format: PostFormat;
    customTopic: string;
  }) => void;
  onGenerate: (params: {
    niche: string;
    language: LanguageOption;
    mood: string;
    format: PostFormat;
    customTopic: string;
  }) => void;
  onUpdatePost: (updated: DailyPost) => void;
  onSavePost: (post: DailyPost) => void;
  onOpenEditor: (slideText?: string) => void;
  onRemixCaption: (style: string) => Promise<void>;
  isRemixing: boolean;
  onUploadCustomPhoto: (dataUrl: string) => void;
  onShowToast: (msg: string) => void;
}

const REMIX_STYLES = [
  "Witty & Relatable",
  "Soft & Poetic",
  "Bold & Confident",
  "Minimal Cool-Girl",
  "Desi Tadka",
];

export function TodayStudio({
  post,
  isSaved,
  isGenerating,
  generationStage,
  isCheckingTrends,
  liveTrendPreview,
  discoveredIdeas,
  isDiscoveringIdeas,
  onDiscoverIdeas,
  referenceImage,
  errorMessage,
  onDismissError,
  noticeMessage,
  onDismissNotice,
  onSetReferenceImage,
  onCheckTrends,
  onGenerate,
  onUpdatePost,
  onSavePost,
  onOpenEditor,
  onRemixCaption,
  isRemixing,
  onUploadCustomPhoto,
  onShowToast,
}: TodayStudioProps) {
  const [niche, setNiche] = useState(post.niche);
  const [language, setLanguage] = useState<LanguageOption>(post.language);
  const [mood, setMood] = useState(post.mood);
  const [format, setFormat] = useState<PostFormat>(post.format);
  const [customTopic, setCustomTopic] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showOverlayPreview, setShowOverlayPreview] = useState(true);
  const [isReadingRef, setIsReadingRef] = useState(false);

  useEffect(() => {
    setNiche(post.niche);
    setLanguage(post.language);
    setMood(post.mood);
    setFormat(post.format);
  }, [post.id, post.niche, post.language, post.mood, post.format]);

  const activePhoto = STARTER_PHOTOS[post.photoKey] || STARTER_PHOTOS.cafe;
  const previewSrc = post.customPhotoUrl || activePhoto.src;

  const copyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onShowToast(`${label} copied`);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onShowToast("Could not copy automatically — please select and copy");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onShowToast("Please choose a valid image file");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onUploadCustomPhoto(reader.result);
        onShowToast("Your photo is now previewed in today's post");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleReferenceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsReadingRef(true);
    try {
      const payload = await prepareReferenceImage(file);
      onSetReferenceImage(payload);
      onShowToast("Reference image ready — we'll match its look in your next post");
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : "Could not load reference image");
    } finally {
      setIsReadingRef(false);
      e.target.value = "";
    }
  };

  const handleQuickDownload = () => {
    const link = document.createElement("a");
    link.href = previewSrc;
    link.download = `roshni-${post.photoKey}-${post.dateKey}.jpg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    onShowToast("Photo saved to your device");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onGenerate({ niche, language, mood, format, customTopic });
  };

  const formatCheckedTime = (iso?: string) => {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
      });
    } catch {
      return "";
    }
  };

  return (
    <div className="space-y-16">
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start justify-between gap-4 rounded-2xl border border-[#f2c6d1] bg-[#fdf1f4]/90 backdrop-blur px-5 py-4 text-sm text-[#7f1d35] shadow-[0_12px_28px_-20px_rgba(168,37,67,0.6)]"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={onDismissError}
            className="text-xs font-semibold underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {noticeMessage && (
        <div
          role="status"
          className="flex items-start justify-between gap-4 rounded-2xl border border-[#ecd9a0] bg-[#fff9e6]/95 backdrop-blur px-5 py-4 text-sm text-[#6b4e00] shadow-[0_12px_28px_-20px_rgba(107,78,0,0.45)]"
        >
          <span>{noticeMessage}</span>
          <button
            type="button"
            onClick={onDismissNotice}
            className="text-xs font-semibold underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Hero Split — Left: Controls & Daily Brief | Right: 4:5 Instagram Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#615c69] tabular-nums">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#c83254]/8 text-[#a82543] px-3 py-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#c83254]" />
                {getTodayDisplayLabel()}
              </span>
              <span className="inline-flex items-center rounded-full bg-white/80 border border-[#16131a]/8 px-3 py-1.5">
                {post.format}
              </span>
              <span className="inline-flex items-center rounded-full bg-white/80 border border-[#16131a]/8 px-3 py-1.5">
                Best time {post.bestTime}
              </span>
            </div>

            <h1 className="font-display text-[clamp(2.4rem,4.4vw,4rem)] leading-[1.02] font-semibold tracking-[-0.035em] text-[#16131a]">
              {post.title}
            </h1>

            <p className="text-[17px] md:text-lg text-[#4b4653] leading-relaxed max-w-xl">
              {post.hookLine}
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="studio-card p-6 md:p-7 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-sm font-semibold text-[#16131a]">
                <span className="grid place-items-center w-7 h-7 rounded-lg bg-[#c83254]/10 text-[#c83254]">
                  <Sparkles className="w-3.5 h-3.5" />
                </span>
                Aaj ka trend-checked post banao
              </span>
              <div
                className="inline-flex items-center p-1 rounded-full bg-[#f3f0ee] border border-[#16131a]/5"
                role="tablist"
                aria-label="Post language"
              >
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    role="tab"
                    aria-selected={language === lang}
                    onClick={() => setLanguage(lang)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      language === lang
                        ? "bg-white text-[#16131a] shadow-[0_2px_8px_-4px_rgba(22,19,26,0.35)]"
                        : "text-[#615c69] hover:text-[#16131a]"
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#5c5c66]">Niche</span>
                <select
                  value={niche}
                  onChange={(e) => setNiche(e.target.value)}
                  className="studio-field w-full h-11 rounded-xl px-3.5 text-sm text-[#16131a]"
                >
                  {NICHES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#5c5c66]">Vibe / Mood</span>
                <select
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  className="studio-field w-full h-11 rounded-xl px-3.5 text-sm text-[#16131a]"
                >
                  {MOODS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#5c5c66]">Format</span>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as PostFormat)}
                  className="studio-field w-full h-11 rounded-xl px-3.5 text-sm text-[#16131a]"
                >
                  {FORMATS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#5c5c66]">
                Optional topic (e.g. Sunday chai, office fit, Jaipur trip, birthday dump)
              </span>
              <input
                type="text"
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                placeholder="Leave blank to pick directly from today's trending ideas..."
                className="studio-field w-full h-11 rounded-xl px-3.5 text-sm text-[#16131a] placeholder:text-[#8b8592]"
              />
            </label>

            {/* Reference Image Attachment */}
            <div className="rounded-2xl border border-dashed border-[#16131a]/15 bg-[#fbf9f8] p-4">
              {referenceImage ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-14 rounded-lg overflow-hidden border border-[#e4e4e8] shrink-0 bg-white">
                      <img
                        src={referenceImage.dataUrl}
                        alt="Uploaded reference inspiration"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#141416] truncate">
                        Reference attached: {referenceImage.name}
                      </p>
                      <p className="text-xs text-[#5c5c66] mt-0.5">
                        Outfit, pose, lighting, and palette will guide your post and photo prompt.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onUploadCustomPhoto(referenceImage.dataUrl);
                        onShowToast("Reference photo applied to post preview");
                      }}
                      className="text-xs font-semibold text-[#141416] hover:text-[#c83254] whitespace-nowrap cursor-pointer"
                    >
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetReferenceImage(null)}
                      aria-label="Remove reference image"
                      className="p-1.5 text-[#5c5c66] hover:text-[#b42318] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-white border border-[#e4e4e8] flex items-center justify-center text-[#5c5c66] shrink-0">
                      <ImagePlus className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#141416]">
                        Reference Image (optional)
                      </p>
                      <p className="text-xs text-[#5c5c66]">
                        Upload an inspo look or selfie so we match its style, pose, and lighting.
                      </p>
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4e4e8] bg-white px-3.5 py-2 text-xs font-semibold text-[#141416] hover:border-[#c83254] hover:text-[#c83254] transition-colors whitespace-nowrap shrink-0 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {isReadingRef ? "Loading..." : "Add Reference"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleReferenceUpload}
                      disabled={isReadingRef}
                      className="sr-only"
                    />
                  </label>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={isGenerating}
                className="studio-btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    {generationStage || "Checking trends & writing..."}
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Check Trends &amp; Generate Post
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isCheckingTrends || isGenerating}
                onClick={() => onCheckTrends({ niche, language, format, customTopic })}
                className="studio-btn-ghost inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-[#16131a] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isCheckingTrends ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <TrendingUp className="w-4 h-4" />
                )}
                {isCheckingTrends ? "Checking..." : "Check Trends"}
              </button>

              <button
                type="button"
                disabled={isDiscoveringIdeas || isGenerating || isCheckingTrends}
                onClick={() => onDiscoverIdeas({ niche, language, format, customTopic })}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#c83254]/25 bg-gradient-to-b from-[#fff7f8] to-[#fcebee] px-4 py-3 text-xs font-semibold text-[#a82543] hover:border-[#c83254]/45 disabled:opacity-60 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isDiscoveringIdeas ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                {isDiscoveringIdeas ? "Researching & discovering..." : "Research & Discover New Niches"}
              </button>

              <button
                type="button"
                onClick={() => onSavePost(post)}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  isSaved
                    ? "border-[#16131a] bg-[#16131a] text-white shadow-[0_10px_20px_-14px_rgba(22,19,26,0.9)]"
                    : "studio-btn-ghost text-[#16131a]"
                }`}
              >
                <Bookmark className={`w-4 h-4 ${isSaved ? "fill-current" : ""}`} />
                {isSaved ? "Saved" : "Save"}
              </button>
            </div>
          </form>
        </div>

        {/* Right: Matched Lookbook Photo Preview */}
        <div className="lg:col-span-5 flex flex-col space-y-4">
          <div className="relative flex-1 min-h-[440px] rounded-[1.75rem] overflow-hidden bg-[#f3f0ee] border border-[#16131a]/8 shadow-[0_34px_70px_-34px_rgba(22,19,26,0.55)]">
            <ResilientImage
              src={previewSrc}
              alt={activePhoto.alt}
              fallbackLabel={activePhoto.label}
              className="w-full h-full object-cover object-center lg:absolute lg:inset-0"
            />
            {showOverlayPreview && post.overlayText && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-7 pt-28">
                <p className="font-display text-xl md:text-2xl leading-snug text-white font-medium">
                  {post.overlayText}
                </p>
                <p className="mt-1.5 text-xs text-white/80">
                  {post.customPhotoUrl ? "Custom photo" : `${activePhoto.label} · ${activePhoto.locationLabel}`}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenEditor()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4e4e8] bg-white px-3.5 py-2 text-xs font-semibold text-[#141416] hover:bg-[#f2f2f4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Edit Card &amp; Filter
              </button>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4e4e8] bg-white px-3.5 py-2 text-xs font-medium text-[#141416] hover:bg-[#f2f2f4] transition-colors whitespace-nowrap shrink-0 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                My Photo
                <input type="file" accept="image/*" onChange={handleFileChange} className="sr-only" />
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowOverlayPreview((prev) => !prev)}
                className="text-xs font-medium text-[#5c5c66] hover:text-[#141416] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {showOverlayPreview ? "Hide Text" : "Show Text"}
              </button>
              <span aria-hidden="true" className="text-[#c8c8d0]">
                ·
              </span>
              <button
                type="button"
                onClick={handleQuickDownload}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#c83254] hover:text-[#a82543] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Save Photo
              </button>
            </div>
          </div>

          {/* Starter Photo Mood Switcher */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {PHOTO_LIST.map((item) => {
              const isSelected = !post.customPhotoUrl && post.photoKey === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    onUpdatePost({ ...post, photoKey: item.key as PhotoKey, customPhotoUrl: undefined })
                  }
                  title={item.label}
                  className={`relative w-12 h-14 rounded-lg overflow-hidden shrink-0 border-2 transition-transform cursor-pointer ${
                    isSelected
                      ? "border-[#c83254] scale-[1.03]"
                      : "border-transparent opacity-75 hover:opacity-100"
                  }`}
                >
                  <ResilientImage
                    src={item.src}
                    alt={item.label}
                    className="w-full h-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {discoveredIdeas && (
        <section className="border-t border-[#e4e4e8] pt-10 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#c83254]">Research-first discovery</p>
              <h2 className="font-display text-2xl font-medium text-[#141416]">New Niches &amp; Content Ideas</h2>
              <p className="text-xs text-[#5c5c66] mt-1">
                Live research checked {formatCheckedTime(discoveredIdeas.research.checkedAt)} · Generated only after research
              </p>
            </div>
          </div>

          {discoveredIdeas.research.news && (
            <div className="rounded-2xl border border-[#ecd9a0] bg-[#fff9e6]/95 p-5 space-y-2">
              <h3 className="text-sm font-semibold text-[#6b4e00]">Trending &amp; Viral News</h3>
              <p className="text-sm text-[#45454d] whitespace-pre-line leading-relaxed">{discoveredIdeas.research.news}</p>
            </div>
          )}
          {discoveredIdeas.research.githubTrends && (
            <div className="rounded-2xl border border-[#c9d6ee] bg-[#f2f6fd] p-5 space-y-2">
              <h3 className="text-sm font-semibold text-[#1f3a6b]">Trending GitHub Repos &amp; Ideas</h3>
              <p className="text-sm text-[#3d4658] whitespace-pre-line leading-relaxed">{discoveredIdeas.research.githubTrends}</p>
            </div>
          )}
          {(discoveredIdeas.research.youtubeTrends || discoveredIdeas.research.youtubeNotice) && (
            <div className="rounded-2xl border border-[#f1c7cf] bg-[#fff3f5] p-5 space-y-2">
              <h3 className="text-sm font-semibold text-[#8f1d3f]">Trending YouTube Videos &amp; Shorts (real views)</h3>
              {discoveredIdeas.research.youtubeTrends ? (
                <p className="text-sm text-[#45454d] whitespace-pre-line leading-relaxed break-words">{discoveredIdeas.research.youtubeTrends}</p>
              ) : (
                <p className="text-xs text-[#8f1d3f]">{discoveredIdeas.research.youtubeNotice}</p>
              )}
            </div>
          )}

          <div className="studio-card p-5 space-y-2">
            <h3 className="text-sm font-semibold text-[#141416]">What the live research found</h3>
            <p className="text-sm text-[#45454d] whitespace-pre-line leading-relaxed">{discoveredIdeas.research.brief}</p>
            {discoveredIdeas.research.sources.length > 0 && (
              <div className="flex flex-wrap gap-x-4 gap-y-2 pt-2">
                {discoveredIdeas.research.sources.map((source) => (
                  <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer"
                    className="text-xs underline underline-offset-4 text-[#a82543]">{source.title}</a>
                ))}
              </div>
            )}
            {discoveredIdeas.research.sources.length === 0 && (
              <p className="text-xs text-amber-700">Search returned findings but no extractable source links. Verify the research before relying on specific claims.</p>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-xl font-medium text-[#141416]">Niche opportunities</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {discoveredIdeas.niches.map((item, index) => (
                <article key={`${item.name}-${index}`} className="rounded-2xl border border-[#16131a]/8 bg-white p-4 space-y-2 shadow-[0_10px_24px_-20px_rgba(22,19,26,0.35)]">
                  <h4 className="text-sm font-semibold text-[#141416]">{item.name}</h4>
                  <p className="text-xs text-[#5c5c66]"><b>Audience:</b> {item.audience}</p>
                  <p className="text-xs text-[#45454d]"><b>Content gap:</b> {item.gap}</p>
                  <p className="text-xs text-[#45454d]"><b>Competition:</b> {item.competition}</p>
                  <p className="text-xs text-[#45454d]">{item.opportunity}</p>
                  <button type="button" onClick={() => { setNiche(item.name); setCustomTopic(""); onShowToast("Niche selected — generate a post when ready"); }}
                    className="mt-1 text-xs font-semibold text-[#c83254] hover:underline">Use this niche</button>
                </article>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-xl font-medium text-[#141416]">Research-backed post &amp; image ideas</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {discoveredIdeas.ideas.map((idea, index) => (
                <article key={`${idea.title}-${index}`} className="rounded-2xl border border-[#16131a]/8 bg-white p-4 space-y-2 shadow-[0_10px_24px_-20px_rgba(22,19,26,0.35)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#141416]">{idea.title}</h4>
                    <span className="rounded-full bg-[#f2f2f4] px-2 py-1 text-[10px] font-medium text-[#555560]">{idea.format}</span>
                  </div>
                  <p className="text-sm font-medium text-[#a82543]">{idea.hook}</p>
                  <p className="text-xs text-[#45454d]"><b>Image / visual:</b> {idea.visualConcept}</p>
                  <p className="text-xs text-[#45454d]"><b>Caption angle:</b> {idea.captionAngle}</p>
                  <p className="text-xs text-[#45454d]"><b>Audience trigger:</b> {idea.audienceTrigger}</p>
                  <p className="text-xs text-[#5c5c66]"><b>Research connection:</b> {idea.researchConnection}</p>
                  <p className="text-[10px] text-[#777782]">{idea.evidenceLabel}</p>
                  <button type="button" onClick={() => { setCustomTopic(`${idea.title}: ${idea.hook}. Visual direction: ${idea.visualConcept}`); onShowToast("Idea added to the post topic field"); }}
                    className="mt-1 text-xs font-semibold text-[#c83254] hover:underline">Use this idea</button>
                </article>
              ))}
            </div>
          </div>
          <p className="text-xs text-[#6b6b75]">{discoveredIdeas.originalityNote}</p>
        </section>
      )}

      {/* Live Trend Research & Reference Match Strip (Shown whenever trends are checked) */}
      {(liveTrendPreview || post.trendInsights) && (
        <section className="border-t border-[#e4e4e8] pt-10 space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-display text-2xl font-medium text-[#141416]">
              Trending Insights Used
            </h2>
            <span className="text-xs text-[#5c5c66] tabular-nums">
              Web-checked {formatCheckedTime(post.trendInsights?.checkedAt || liveTrendPreview?.checkedAt)}
              {post.trendInsights?.sources?.length || liveTrendPreview?.sources?.length
                ? ` · ${(post.trendInsights?.sources?.length || liveTrendPreview?.sources?.length)} sources`
                : ""}
            </span>
          </div>

          {post.trendInsights ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-4">
                {(post.trendInsights.news || liveTrendPreview?.news) && (
                  <div className="rounded-xl border border-[#e8d18a] bg-[#fff9e6] p-4 space-y-1.5">
                    <h3 className="text-xs font-semibold text-[#6b4e00]">Trending &amp; Viral News</h3>
                    <p className="text-sm text-[#45454d] whitespace-pre-line leading-relaxed">
                      {post.trendInsights.news || liveTrendPreview?.news}
                    </p>
                  </div>
                )}
                {liveTrendPreview?.githubTrends && (
                  <div className="rounded-2xl border border-[#c9d6ee] bg-[#f2f6fd] p-4 space-y-1.5">
                    <h3 className="text-xs font-semibold text-[#1f3a6b]">Trending GitHub Repos &amp; Ideas</h3>
                    <p className="text-sm text-[#3d4658] whitespace-pre-line leading-relaxed">{liveTrendPreview.githubTrends}</p>
                  </div>
                )}
                {(liveTrendPreview?.youtubeTrends || liveTrendPreview?.youtubeNotice) && (
                  <div className="rounded-2xl border border-[#f1c7cf] bg-[#fff3f5] p-4 space-y-1.5">
                    <h3 className="text-xs font-semibold text-[#8f1d3f]">Trending YouTube Videos &amp; Shorts (real views)</h3>
                    {liveTrendPreview?.youtubeTrends ? (
                      <p className="text-sm text-[#45454d] whitespace-pre-line leading-relaxed break-words">{liveTrendPreview.youtubeTrends}</p>
                    ) : (
                      <p className="text-xs text-[#8f1d3f]">{liveTrendPreview?.youtubeNotice}</p>
                    )}
                  </div>
                )}
                <p className="text-[15px] text-[#28282e] leading-relaxed">
                  {post.trendInsights.summary}
                </p>
                {post.trendInsights.whyItWorks && (
                  <p className="text-sm text-[#5c5c66] leading-relaxed">
                    <span className="font-semibold text-[#141416]">Why it gets views: </span>
                    {post.trendInsights.whyItWorks}
                  </p>
                )}

                {post.trendInsights.referenceBreakdown && (
                  <div className="studio-card p-4 flex items-start gap-4">
                    {post.referenceImageUrl && (
                      <div className="w-14 h-16 rounded-lg overflow-hidden shrink-0 bg-[#f2f2f4]">
                        <img
                          src={post.referenceImageUrl}
                          alt="Reference image analyzed"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#141416]">
                        Reference Image Match
                      </p>
                      <p className="text-sm text-[#45454d] leading-relaxed">
                        {post.trendInsights.referenceBreakdown}
                      </p>
                    </div>
                  </div>
                )}

                {post.trendInsights.sources.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
                    <span className="text-xs font-medium text-[#5c5c66]">Sources:</span>
                    {post.trendInsights.sources.map((src) => (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#141416] underline decoration-[#c8c8d0] underline-offset-4 hover:text-[#c83254] hover:decoration-[#c83254]"
                      >
                        <span className="max-w-[180px] truncate">{src.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {post.trendInsights.trendingHooks.length > 0 && (
                <div className="lg:col-span-5 space-y-2.5">
                  <h3 className="text-xs font-semibold text-[#141416]">
                    Trending Hook Options
                  </h3>
                  <ul className="divide-y divide-[#e4e4e8] border-t border-[#e4e4e8]">
                    {post.trendInsights.trendingHooks.map((hook, idx) => (
                      <li
                        key={idx}
                        className="py-3 flex items-start justify-between gap-3 text-sm text-[#323238]"
                      >
                        <span className="leading-relaxed">{hook}</span>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdatePost({ ...post, hookLine: hook, overlayText: hook });
                            onShowToast("Hook updated in preview");
                          }}
                          className="text-xs font-semibold text-[#c83254] hover:text-[#a82543] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Use Hook
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : liveTrendPreview ? (
            <div className="space-y-4">
              {liveTrendPreview.news && (
                <div className="rounded-xl border border-[#e8d18a] bg-[#fff9e6] p-5 space-y-1.5">
                  <h3 className="text-xs font-semibold text-[#6b4e00]">Trending &amp; Viral News</h3>
                  <p className="text-sm text-[#45454d] whitespace-pre-line leading-relaxed">{liveTrendPreview.news}</p>
                </div>
              )}
              {liveTrendPreview.githubTrends && (
                <div className="rounded-2xl border border-[#c9d6ee] bg-[#f2f6fd] p-5 space-y-1.5">
                  <h3 className="text-xs font-semibold text-[#1f3a6b]">Trending GitHub Repos &amp; Ideas</h3>
                  <p className="text-sm text-[#3d4658] whitespace-pre-line leading-relaxed">{liveTrendPreview.githubTrends}</p>
                </div>
              )}
              {(liveTrendPreview.youtubeTrends || liveTrendPreview.youtubeNotice) && (
                <div className="rounded-2xl border border-[#f1c7cf] bg-[#fff3f5] p-5 space-y-1.5">
                  <h3 className="text-xs font-semibold text-[#8f1d3f]">Trending YouTube Videos &amp; Shorts (real views)</h3>
                  {liveTrendPreview.youtubeTrends ? (
                    <p className="text-sm text-[#45454d] whitespace-pre-line leading-relaxed break-words">{liveTrendPreview.youtubeTrends}</p>
                  ) : (
                    <p className="text-xs text-[#8f1d3f]">{liveTrendPreview.youtubeNotice}</p>
                  )}
                </div>
              )}
              <div className="studio-card p-5 text-sm text-[#323238] whitespace-pre-line leading-relaxed">
                {liveTrendPreview.brief}
              </div>
              {liveTrendPreview.sources.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="text-xs font-medium text-[#5c5c66]">Sources:</span>
                  {liveTrendPreview.sources.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#141416] underline decoration-[#c8c8d0] underline-offset-4 hover:text-[#c83254]"
                    >
                      <span className="max-w-[200px] truncate">{src.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </section>
      )}

      {/* Section 2: Caption, Hashtags & Remix Kit */}
      <section className="border-t border-[#e4e4e8] pt-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-medium text-[#141416]">
                Caption &amp; Viral Hook
              </h2>
              <p className="text-sm text-[#5c5c66] mt-1">
                Edit freely or switch the vibe with one tap before posting.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => copyText("caption", post.caption, "Caption")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4e4e8] bg-white px-3.5 py-2 text-xs font-semibold text-[#141416] hover:bg-[#f2f2f4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === "caption" ? (
                  <Check className="w-3.5 h-3.5 text-[#1f6f43]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedKey === "caption" ? "Copied" : "Copy Caption"}
              </button>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    "full",
                    `${post.caption}\n\n.\n.\n${post.hashtags.join(" ")}`,
                    "Caption & hashtags",
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#141416] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2c2c32] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === "full" ? "Copied All" : "Copy All"}
              </button>
            </div>
          </div>

          <textarea
            value={post.caption}
            onChange={(e) => onUpdatePost({ ...post, caption: e.target.value })}
            rows={7}
            aria-label="Instagram caption editor"
            className="studio-field w-full rounded-2xl p-5 text-[15px] leading-relaxed text-[#16131a] resize-y"
          />

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-medium text-[#5c5c66] mr-1">Remix tone:</span>
            {REMIX_STYLES.map((style) => (
              <button
                key={style}
                type="button"
                disabled={isRemixing}
                onClick={() => onRemixCaption(style)}
                className="rounded-md border border-[#e4e4e8] bg-white px-3 py-1.5 text-xs font-medium text-[#141416] hover:border-[#c83254] hover:text-[#c83254] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {style}
              </button>
            ))}
          </div>

          <div className="pt-4 border-t border-[#e4e4e8] grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#141416]">Short 1-Line Option</span>
                <button
                  type="button"
                  onClick={() => copyText("alt", post.altCaption, "Short caption")}
                  className="text-xs text-[#5c5c66] hover:text-[#c83254] cursor-pointer"
                >
                  Copy
                </button>
              </div>
              <p className="text-sm text-[#45454d] leading-relaxed">{post.altCaption}</p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#141416]">Pinned First Comment</span>
                <button
                  type="button"
                  onClick={() => copyText("comment", post.firstComment, "First comment")}
                  className="text-xs text-[#5c5c66] hover:text-[#c83254] cursor-pointer"
                >
                  Copy
                </button>
              </div>
              <p className="text-sm text-[#45454d] leading-relaxed">{post.firstComment}</p>
            </div>
          </div>
        </div>

        {/* Right: Hashtags & Carousel Lines */}
        <div className="lg:col-span-5 space-y-8">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-medium text-[#141416]">
                Curated Hashtags
              </h3>
              <button
                type="button"
                onClick={() => copyText("tags", post.hashtags.join(" "), "Hashtags")}
                className="text-xs font-semibold text-[#c83254] hover:text-[#a82543] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === "tags" ? "Copied" : "Copy 12 tags"}
              </button>
            </div>
            <p className="text-sm leading-7 text-[#45454d] font-normal select-all">
              {post.hashtags.join("  ")}
            </p>
          </div>

          <div className="border-t border-[#e4e4e8] pt-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-medium text-[#141416]">
                Carousel Slide Lines
              </h3>
              <button
                type="button"
                onClick={() => onOpenEditor(post.carouselSlides[0] || post.overlayText)}
                className="text-xs font-semibold text-[#c83254] hover:text-[#a82543] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Design slides
              </button>
            </div>
            <ol className="divide-y divide-[#e4e4e8]">
              {post.carouselSlides.map((line, index) => (
                <li key={index} className="py-3 flex items-start justify-between gap-4">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-xs text-[#787882] tabular-nums">
                      0{index + 1}
                    </span>
                    <span className="text-sm text-[#141416] leading-relaxed">{line}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenEditor(line)}
                    className="text-xs text-[#5c5c66] hover:text-[#141416] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Use
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Section 3: Photo Shot Guide & Reel Storyboard */}
      <section className="border-t border-[#e4e4e8] pt-12 space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-medium text-[#141416]">
              Photo Shot Guide
            </h2>
            <p className="text-sm text-[#5c5c66] mt-1">
              Exact setup shaped by today&apos;s trends{post.referenceImageUrl ? " and your reference image" : ""} — natural lighting, outfit, and edit tip.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5c5c66]">
            <Camera className="w-3.5 h-3.5" />
            {activePhoto.moodNote}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
          {[
            { label: "Outfit", value: post.photoGuide.outfit },
            { label: "Pose", value: post.photoGuide.pose },
            { label: "Lighting", value: post.photoGuide.lighting },
            { label: "Location", value: post.photoGuide.location },
            { label: "Edit Tip", value: post.photoGuide.editingTip },
          ].map((item) => (
            <div key={item.label} className="space-y-2 border-t border-[#e4e4e8] pt-4">
              <h3 className="text-xs font-semibold text-[#141416]">{item.label}</h3>
              <p className="text-sm text-[#45454d] leading-relaxed">{item.value}</p>
            </div>
          ))}
        </div>

        {/* Ready-to-copy AI Image Prompt */}
        <div className="studio-card p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#141416]">
                AI Photo Prompt (Trend + Reference Ready)
              </h3>
              <p className="text-xs text-[#5c5c66] mt-0.5">
                Copy and paste this detailed prompt into any image tool to recreate this exact look.
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText("prompt", post.photoGuide.imagePrompt, "Photo prompt")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4e4e8] bg-[#fafafa] px-3.5 py-2 text-xs font-semibold text-[#141416] hover:bg-[#f2f2f4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedKey === "prompt" ? <Check className="w-3.5 h-3.5 text-[#1f6f43]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === "prompt" ? "Copied" : "Copy Prompt"}
            </button>
          </div>
          <p className="text-sm text-[#323238] leading-relaxed font-mono bg-[#fafafa] rounded-lg p-4 border border-[#e4e4e8]">
            {post.photoGuide.imagePrompt}
          </p>
        </div>

        {/* Complete Reel / Video Script */}
        {post.videoScript && (
          <div className="studio-card p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#c83254]">Complete Reel / Video Script</p>
                <h3 className="font-display text-xl font-medium text-[#141416] mt-1">
                  {post.videoScript.title}
                </h3>
                <p className="text-xs text-[#5c5c66] mt-1 tabular-nums">
                  {post.videoScript.duration} · {post.videoScript.audioSuggestion}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    "video-script",
                    [
                      post.videoScript!.title,
                      `Duration: ${post.videoScript!.duration}`,
                      `Hook: ${post.videoScript!.hook}`,
                      `Voiceover:\n${post.videoScript!.voiceover}`,
                      ...post.videoScript!.scenes.map(
                        (s) => `${s.time} | ${s.visual} | VO: ${s.voiceover} | Text: ${s.onScreenText} | ${s.action}`,
                      ),
                      `B-roll: ${post.videoScript!.bRoll.join("; ")}`,
                      `CTA: ${post.videoScript!.callToAction}`,
                      `Editing: ${post.videoScript!.editingNotes}`,
                    ].join("\n"),
                    "Video script",
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4e4e8] bg-[#fafafa] px-3.5 py-2 text-xs font-semibold text-[#141416] hover:bg-[#f2f2f4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === "video-script" ? <Check className="w-3.5 h-3.5 text-[#1f6f43]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === "video-script" ? "Copied" : "Copy Full Script"}
              </button>
            </div>

            <div className="rounded-lg bg-[#fff7f8] border border-[#c83254]/20 p-4">
              <p className="text-xs font-semibold text-[#a82543]">First 3-second hook</p>
              <p className="text-sm text-[#323238] mt-1 leading-relaxed">{post.videoScript.hook}</p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <h4 className="text-sm font-semibold text-[#141416]">Full voiceover</h4>
                <button
                  type="button"
                  onClick={() => copyText("video-vo", post.videoScript!.voiceover, "Voiceover")}
                  className="text-xs font-semibold text-[#c83254] hover:text-[#a82543] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedKey === "video-vo" ? "Copied" : "Copy Voiceover"}
                </button>
              </div>
              <p className="text-sm text-[#323238] whitespace-pre-line leading-relaxed mt-2">{post.videoScript.voiceover}</p>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-[#141416] mb-2">Scene-by-scene breakdown</h4>
              <ol className="divide-y divide-[#e4e4e8] border-t border-[#e4e4e8]">
                {post.videoScript.scenes.map((scene, idx) => (
                  <li key={idx} className="py-3.5 grid grid-cols-1 md:grid-cols-12 gap-x-4 gap-y-1 text-sm">
                    <span className="md:col-span-2 font-mono text-xs text-[#c83254] pt-0.5 tabular-nums">{scene.time}</span>
                    <div className="md:col-span-10 space-y-1 text-[#323238] leading-relaxed">
                      <p><b className="text-[#141416]">Visual:</b> {scene.visual}</p>
                      <p><b className="text-[#141416]">Voiceover:</b> {scene.voiceover}</p>
                      <p><b className="text-[#141416]">On-screen text:</b> {scene.onScreenText}</p>
                      <p className="text-xs text-[#5c5c66]"><b>Camera / cut:</b> {scene.action}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {post.videoScript.bRoll.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold text-[#141416] mb-2">Supporting b-roll shots</h4>
                <ul className="list-disc pl-5 space-y-1 text-sm text-[#45454d] leading-relaxed">
                  {post.videoScript.bRoll.map((shot, idx) => (
                    <li key={idx}>{shot}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="border-t border-[#e4e4e8] pt-3">
                <h4 className="text-xs font-semibold text-[#141416]">Call to action</h4>
                <p className="text-[#45454d] mt-1 leading-relaxed">{post.videoScript.callToAction}</p>
              </div>
              <div className="border-t border-[#e4e4e8] pt-3">
                <h4 className="text-xs font-semibold text-[#141416]">Editing notes</h4>
                <p className="text-[#45454d] mt-1 leading-relaxed">{post.videoScript.editingNotes}</p>
              </div>
            </div>
          </div>
        )}

        {/* Reel + Story row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 pt-2">
          <div className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-xl font-medium text-[#141416]">
                Quick Reel Storyboard
              </h3>
              <span className="text-xs text-[#5c5c66] tabular-nums">
                {post.reelIdea.duration} · {post.reelIdea.audioVibe}
              </span>
            </div>
            <ol className="divide-y divide-[#e4e4e8] border-t border-[#e4e4e8]">
              {post.reelIdea.scenes.map((scene, idx) => (
                <li key={idx} className="py-3.5 flex gap-3.5 text-sm text-[#323238] leading-relaxed">
                  <span className="font-mono text-xs text-[#787882] pt-0.5 tabular-nums">
                    0{idx + 1}
                  </span>
                  <span>{scene}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="space-y-4">
            <h3 className="font-display text-xl font-medium text-[#141416]">
              Story Engagement Prompts
            </h3>
            <ul className="divide-y divide-[#e4e4e8] border-t border-[#e4e4e8]">
              {post.storyIdeas.map((idea, idx) => (
                <li key={idx} className="py-3.5 flex items-start justify-between gap-4 text-sm text-[#323238] leading-relaxed">
                  <span>{idea}</span>
                  <button
                    type="button"
                    onClick={() => copyText(`story-${idx}`, idea, "Story prompt")}
                    className="text-xs text-[#5c5c66] hover:text-[#c83254] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Copy
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
