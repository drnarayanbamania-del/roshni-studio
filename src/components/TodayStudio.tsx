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
  liveTrendPreview: { brief: string; sources: TrendSource[]; checkedAt: string } | null;
  discoveredIdeas: {
    niches: Array<{ name: string; audience: string; gap: string; competition: string; opportunity: string }>;
    ideas: Array<{ title: string; format: string; hook: string; visualConcept: string; captionAngle: string; audienceTrigger: string; researchConnection: string; evidenceLabel: string }>;
    originalityNote: string;
    research: { brief: string; sources: TrendSource[]; checkedAt: string };
  } | null;
  isDiscoveringIdeas: boolean;
  onDiscoverIdeas: (params: { niche: string; language: LanguageOption; format: PostFormat; customTopic: string }) => void;
  referenceImage: ReferenceImagePayload | null;
  errorMessage: string | null;
  onDismissError: () => void;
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
          className="flex items-start justify-between gap-4 rounded-xl border border-[#e8b4c0] bg-[#fcf1f4] px-5 py-4 text-sm text-[#7f1d35]"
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

      {/* Hero Split — Left: Controls & Daily Brief | Right: 4:5 Instagram Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#5c5c66] tabular-nums">
              <span>{getTodayDisplayLabel()}</span>
              <span aria-hidden="true">·</span>
              <span>{post.format}</span>
              <span aria-hidden="true">·</span>
              <span>Best time {post.bestTime}</span>
            </div>

            <h1 className="font-display text-[clamp(2.15rem,3.8vw,3.35rem)] leading-[1.08] font-medium tracking-[-0.02em] text-[#141416]">
              {post.title}
            </h1>

            <p className="text-base md:text-lg text-[#45454d] leading-relaxed max-w-xl">
              {post.hookLine}
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-[#e4e4e8] bg-white p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-semibold text-[#141416]">
                Aaj ka trend-checked post banao
              </span>
              <div
                className="inline-flex items-center p-1 rounded-lg bg-[#f2f2f4]"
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
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      language === lang
                        ? "bg-white text-[#141416] shadow-xs"
                        : "text-[#5c5c66] hover:text-[#141416]"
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
                  className="w-full h-10 rounded-lg border border-[#e4e4e8] bg-[#fafafa] px-3 text-sm text-[#141416] focus:outline-none focus:ring-2 focus:ring-[#c83254]/30 focus:border-[#c83254]"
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
                  className="w-full h-10 rounded-lg border border-[#e4e4e8] bg-[#fafafa] px-3 text-sm text-[#141416] focus:outline-none focus:ring-2 focus:ring-[#c83254]/30 focus:border-[#c83254]"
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
                  className="w-full h-10 rounded-lg border border-[#e4e4e8] bg-[#fafafa] px-3 text-sm text-[#141416] focus:outline-none focus:ring-2 focus:ring-[#c83254]/30 focus:border-[#c83254]"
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
                className="w-full h-10 rounded-lg border border-[#e4e4e8] bg-[#fafafa] px-3.5 text-sm text-[#141416] placeholder:text-[#787882] focus:outline-none focus:ring-2 focus:ring-[#c83254]/30 focus:border-[#c83254]"
              />
            </label>

            {/* Reference Image Attachment */}
            <div className="rounded-xl border border-dashed border-[#d4d4dc] bg-[#fafafa] p-3.5">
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
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#c83254] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#a82543] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#e4e4e8] bg-white px-4 py-2.5 text-sm font-medium text-[#141416] hover:bg-[#f2f2f4] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#c83254]/30 bg-[#fff7f8] px-4 py-2.5 text-xs font-semibold text-[#a82543] hover:bg-[#fce9ed] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                className={`inline-flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSaved
                    ? "border-[#141416] bg-[#141416] text-white"
                    : "border-[#e4e4e8] bg-white text-[#141416] hover:bg-[#f2f2f4]"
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
          <div className="relative flex-1 min-h-[420px] rounded-2xl overflow-hidden bg-[#f2f2f4] border border-[#e4e4e8]">
            <ResilientImage
              src={previewSrc}
              alt={activePhoto.alt}
              fallbackLabel={activePhoto.label}
              className="w-full h-full object-cover object-center lg:absolute lg:inset-0"
            />
            {showOverlayPreview && post.overlayText && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-6 pt-20">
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

          <div className="rounded-xl border border-[#e4e4e8] bg-white p-5 space-y-2">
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
                <article key={`${item.name}-${index}`} className="rounded-xl border border-[#e4e4e8] bg-white p-4 space-y-2">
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
                <article key={`${idea.title}-${index}`} className="rounded-xl border border-[#e4e4e8] bg-white p-4 space-y-2">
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
                  <div className="rounded-xl border border-[#e4e4e8] bg-white p-4 flex items-start gap-4">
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
              <div className="rounded-xl border border-[#e4e4e8] bg-white p-5 text-sm text-[#323238] whitespace-pre-line leading-relaxed">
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
            className="w-full rounded-xl border border-[#e4e4e8] bg-white p-5 text-[15px] leading-relaxed text-[#141416] focus:outline-none focus:ring-2 focus:ring-[#c83254]/25 focus:border-[#c83254] resize-y"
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
        <div className="rounded-2xl border border-[#e4e4e8] bg-white p-6 space-y-3">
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
