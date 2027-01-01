/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Bookmark, Instagram, KeyRound, SlidersHorizontal, Sparkles } from "lucide-react";
import {
  CURATED_DAILY_STARTERS,
  getDefaultTodayPost,
  getDefaultWeeklyPlan,
  getUpcomingDates,
} from "./data/studioData";
import type {
  ActiveTab,
  DailyPost,
  LanguageOption,
  PhotoKey,
  PostFormat,
  PostStatus,
  ReferenceImagePayload,
  TrendSource,
  WeekDayPlan,
} from "./types";
import { resizeDataUrlToPayload } from "./utils/imageUtils";
import { consumeInstagramHash } from "./utils/instagram";
import { readYoutubeApiKey } from "./utils/youtube";
import { TodayStudio } from "./components/TodayStudio";
import { PhotoEditor } from "./components/PhotoEditor";
import { WeeklyPlanner } from "./components/WeeklyPlanner";
import { SavedVault } from "./components/SavedVault";
import { InstagramDesk } from "./components/InstagramDesk";
import { ApiSettingsModal } from "./components/ApiSettingsModal";

const STORAGE_CURRENT_KEY = "roshni_current_post_v1";
const STORAGE_SAVED_KEY = "roshni_saved_posts_v1";
const STORAGE_WEEK_KEY = "roshni_weekly_plan_v1";
const STORAGE_DAILY_AUTO_KEY = "roshni_daily_auto_v1";

function safeReadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function computeStreak(posts: DailyPost[]): number {
  const postedDates = Array.from(
    new Set(posts.filter((p) => p.status === "Posted").map((p) => p.dateKey)),
  ).sort((a, b) => b.localeCompare(a));

  if (postedDates.length === 0) return 0;

  let streak = 0;
  const cursor = new Date();
  const todayIso = cursor.toISOString().slice(0, 10);
  const yesterday = new Date(cursor);
  yesterday.setDate(cursor.getDate() - 1);
  const yesterdayIso = yesterday.toISOString().slice(0, 10);

  if (postedDates[0] !== todayIso && postedDates[0] !== yesterdayIso) {
    return 0;
  }

  let checkDate = new Date(postedDates[0]);
  for (const dateStr of postedDates) {
    const expected = checkDate.toISOString().slice(0, 10);
    if (dateStr === expected) {
      streak += 1;
      checkDate.setDate(checkDate.getDate() - 1);
    } else if (dateStr < expected) {
      break;
    }
  }
  return streak;
}

const NAV_ITEMS: { id: ActiveTab; label: string; icon: typeof Sparkles }[] = [
  { id: "today", label: "Today", icon: Sparkles },
  { id: "editor", label: "Photo Editor", icon: SlidersHorizontal },
  { id: "planner", label: "Weekly Plan", icon: CalendarDays },
  { id: "instagram", label: "Instagram", icon: Instagram },
  { id: "saved", label: "Saved", icon: Bookmark },
];

import { apiFetch, readJson } from "./utils/api";

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("today");

  const [currentPost, setCurrentPost] = useState<DailyPost>(() =>
    safeReadStorage<DailyPost>(STORAGE_CURRENT_KEY, getDefaultTodayPost()),
  );

  const [savedPosts, setSavedPosts] = useState<DailyPost[]>(() => {
    const initial = safeReadStorage<DailyPost[]>(STORAGE_SAVED_KEY, []);
    if (initial.length > 0) return initial;
    // Seed 2 starter lookbook posts so the Saved tab looks curated right away
    const today = new Date().toISOString().slice(0, 10);
    return CURATED_DAILY_STARTERS.slice(0, 2).map((item, idx) => ({
      ...item,
      id: `seed-saved-${idx}`,
      createdAt: new Date(Date.now() - idx * 86400000).toISOString(),
      dateKey: today,
      status: idx === 0 ? "Ready" : "Posted",
    }));
  });

  const [weeklyPlan, setWeeklyPlan] = useState<WeekDayPlan[]>(() =>
    safeReadStorage<WeekDayPlan[]>(STORAGE_WEEK_KEY, getDefaultWeeklyPlan()),
  );

  const [editorInitialText, setEditorInitialText] = useState<string | undefined>(undefined);
  const [referenceImage, setReferenceImage] = useState<ReferenceImagePayload | null>(null);
  const [liveTrendPreview, setLiveTrendPreview] = useState<{
    brief: string;
    news?: string;
    githubTrends?: string;
    youtubeTrends?: string;
    youtubeNotice?: string;
    sources: TrendSource[];
    checkedAt: string;
  } | null>(null);
  const [discoveredIdeas, setDiscoveredIdeas] = useState<{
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
  } | null>(null);
  const [isDiscoveringIdeas, setIsDiscoveringIdeas] = useState(false);
  const [weekTrendNote, setWeekTrendNote] = useState<{
    summary: string;
    checkedAt: string;
    sources: TrendSource[];
  } | null>(null);
  const [isGeneratingPost, setIsGeneratingPost] = useState(false);
  const [generationStage, setGenerationStage] = useState<string | null>(null);
  const [isCheckingTrends, setIsCheckingTrends] = useState(false);
  const [isRemixing, setIsRemixing] = useState(false);
  const [isGeneratingWeek, setIsGeneratingWeek] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [weekError, setWeekError] = useState<string | null>(null);
  const [weekNotice, setWeekNotice] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showApiSettings, setShowApiSettings] = useState(false);

  useEffect(() => {
    try {
      // Omit huge custom data URLs if storage quota is tight
      const persistable: DailyPost = {
        ...currentPost,
        customPhotoUrl:
          currentPost.customPhotoUrl && currentPost.customPhotoUrl.length < 400_000
            ? currentPost.customPhotoUrl
            : undefined,
        referenceImageUrl:
          currentPost.referenceImageUrl && currentPost.referenceImageUrl.length < 250_000
            ? currentPost.referenceImageUrl
            : undefined,
      };
      localStorage.setItem(STORAGE_CURRENT_KEY, JSON.stringify(persistable));
    } catch {
      // Ignore quota exceeded
    }
  }, [currentPost]);

  useEffect(() => {
    try {
      const compact = savedPosts.map((p) => ({
        ...p,
        customPhotoUrl:
          p.customPhotoUrl && p.customPhotoUrl.length < 200_000 ? p.customPhotoUrl : undefined,
        referenceImageUrl:
          p.referenceImageUrl && p.referenceImageUrl.length < 150_000
            ? p.referenceImageUrl
            : undefined,
      }));
      localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(compact));
    } catch {
      // Ignore quota exceeded
    }
  }, [savedPosts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WEEK_KEY, JSON.stringify(weeklyPlan));
    } catch {
      // Ignore quota exceeded
    }
  }, [weeklyPlan]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2400);
  };

  // Pick up the Instagram login result that the server sends in the URL hash.
  useEffect(() => {
    const result = consumeInstagramHash();
    if (!result) return;
    setActiveTab("instagram");
    if (result.status === "connected") {
      showToast(
        result.connection.username
          ? `Instagram connected as @${result.connection.username}`
          : "Instagram connected",
      );
    } else {
      showToast(result.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const instagramCaption = useMemo(() => {
    const tags = currentPost.hashtags
      .map((tag) => (tag.startsWith("#") ? tag : `#${tag}`))
      .filter(Boolean);
    return `${currentPost.caption}${tags.length ? `\n\n${tags.join(" ")}` : ""}`.trim();
  }, [currentPost.caption, currentPost.hashtags]);

  const isCurrentSaved = useMemo(
    () => savedPosts.some((p) => p.id === currentPost.id),
    [savedPosts, currentPost.id],
  );

  const postedStreak = useMemo(() => computeStreak(savedPosts), [savedPosts]);
  const weekReadyCount = useMemo(
    () => weeklyPlan.filter((d) => d.status === "Ready" || d.status === "Posted").length,
    [weeklyPlan],
  );

  const handleCheckTrends = async (params: {
    niche: string;
    language: LanguageOption;
    format: PostFormat;
    customTopic: string;
  }) => {
    setIsCheckingTrends(true);
    setPostError(null);
    try {
      const response = await apiFetch("/api/research-trends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...params,
          youtubeApiKey: readYoutubeApiKey(),
          dayLabel: new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" }),
        }),
      });
      const data = await readJson(response, "Could not check live trends right now.");
      if (!response.ok || data.error) {
        throw new Error(data.error || "Could not check live trends right now.");
      }
      setLiveTrendPreview({
        brief: data.brief,
        news: typeof data.news === "string" ? data.news : "",
        githubTrends: typeof data.githubTrends === "string" ? data.githubTrends : "",
        youtubeTrends: typeof data.youtubeTrends === "string" ? data.youtubeTrends : "",
        youtubeNotice: typeof data.youtubeNotice === "string" ? data.youtubeNotice : undefined,
        sources: Array.isArray(data.sources) ? data.sources : [],
        checkedAt: data.checkedAt || new Date().toISOString(),
      });
      setAiNotice(data.fallbackNotice || null);
      showToast("Live trending ideas loaded");
      return data as { brief: string; sources: TrendSource[]; checkedAt: string };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not check live trends right now.";
      setPostError(message);
      return null;
    } finally {
      setIsCheckingTrends(false);
    }
  };

  const handleDiscoverIdeas = async (params: {
    niche: string;
    language: LanguageOption;
    format: PostFormat;
    customTopic: string;
  }) => {
    setIsDiscoveringIdeas(true);
    setPostError(null);
    setDiscoveredIdeas(null);
    try {
      const response = await apiFetch("/api/discover-ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...params, youtubeApiKey: readYoutubeApiKey() }),
      });
      const data = await readJson(response, "Live research and idea discovery failed.");
      if (!response.ok || data.error) {
        throw new Error(data.error || "Live research and idea discovery failed.");
      }
      if (!data.research?.brief || !Array.isArray(data.ideas) || !Array.isArray(data.niches)) {
        throw new Error("Research did not return a complete result. No ideas were accepted.");
      }
      setLiveTrendPreview({
        brief: data.research.brief,
        news: typeof data.research.news === "string" ? data.research.news : "",
        githubTrends: typeof data.research.githubTrends === "string" ? data.research.githubTrends : "",
        youtubeTrends: typeof data.research.youtubeTrends === "string" ? data.research.youtubeTrends : "",
        youtubeNotice:
          typeof data.research.youtubeNotice === "string" ? data.research.youtubeNotice : undefined,
        sources: Array.isArray(data.research.sources) ? data.research.sources : [],
        checkedAt: data.research.checkedAt || new Date().toISOString(),
      });
      setDiscoveredIdeas(data);
      setAiNotice(data.fallbackNotice || null);
      showToast("Live research complete — new niche and ideas discovered");
    } catch (err) {
      setPostError(err instanceof Error ? err.message : "Could not discover ideas.");
    } finally {
      setIsDiscoveringIdeas(false);
    }
  };

  const handleGeneratePost = async (params: {
    niche: string;
    language: LanguageOption;
    mood: string;
    format: PostFormat;
    customTopic: string;
    dayLabel?: string;
  }) => {
    setIsGeneratingPost(true);
    setPostError(null);
    const dayLabel =
      params.dayLabel ||
      new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" });

    try {
      // Step 1: Always check live trending ideas & views first
      setGenerationStage("Checking live trends...");
      const trendRes = await apiFetch("/api/research-trends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          niche: params.niche,
          language: params.language,
          format: params.format,
          customTopic: params.customTopic,
          youtubeApiKey: readYoutubeApiKey(),
          dayLabel,
        }),
      });
      const trendData = await readJson(trendRes, "Failed to check live trends.");
      if (!trendRes.ok || trendData.error) {
        throw new Error(trendData.error || "Failed to check live trends.");
      }
      setLiveTrendPreview({
        brief: trendData.brief,
        news: typeof trendData.news === "string" ? trendData.news : "",
        githubTrends: typeof trendData.githubTrends === "string" ? trendData.githubTrends : "",
        youtubeTrends: typeof trendData.youtubeTrends === "string" ? trendData.youtubeTrends : "",
        youtubeNotice:
          typeof trendData.youtubeNotice === "string" ? trendData.youtubeNotice : undefined,
        sources: Array.isArray(trendData.sources) ? trendData.sources : [],
        checkedAt: trendData.checkedAt || new Date().toISOString(),
      });
      const researchNotice: string | null = trendData.fallbackNotice || null;

      // Step 2: Generate the post + photo guide using those live trends and any reference image
      setGenerationStage(
        referenceImage ? "Matching reference & writing post..." : "Crafting trend-backed post...",
      );
      const response = await apiFetch("/api/generate-post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...params,
          dayLabel,
          trendBrief: trendData.brief,
          trendNews: trendData.news || "",
          trendVideos: trendData.youtubeTrends || "",
          trendSources: trendData.sources,
          trendCheckedAt: trendData.checkedAt,
          referenceImage: referenceImage
            ? { base64: referenceImage.base64, mimeType: referenceImage.mimeType }
            : null,
        }),
      });
      const data = await readJson(response, "Failed to generate today's post.");
      if (!response.ok || data.error) {
        throw new Error(data.error || "Failed to generate today's post.");
      }

      const generated = data.post;
      const now = new Date();
      const newPost: DailyPost = {
        ...generated,
        id: `post-${now.getTime()}`,
        createdAt: now.toISOString(),
        dateKey: now.toISOString().slice(0, 10),
        customPhotoUrl: currentPost.customPhotoUrl,
        referenceImageUrl: referenceImage?.dataUrl,
        status: "Ready",
      };
      setCurrentPost(newPost);
      setAiNotice(data.fallbackNotice || researchNotice);
      setActiveTab("today");
      showToast(
        referenceImage
          ? "Trend-checked post matched to your reference"
          : "Trend-checked viral post is ready",
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not generate post right now. Please try again.";
      setPostError(message);
    } finally {
      setIsGeneratingPost(false);
      setGenerationStage(null);
    }
  };

  const handleRemixCaption = async (style: string) => {
    setIsRemixing(true);
    setPostError(null);
    try {
      const response = await apiFetch("/api/remix-caption", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caption: currentPost.caption,
          style,
          language: currentPost.language,
          niche: currentPost.niche,
        }),
      });
      const data = await readJson(response, "Failed to remix caption.");
      if (!response.ok || data.error) {
        throw new Error(data.error || "Failed to remix caption.");
      }
      setCurrentPost((prev) => ({
        ...prev,
        mood: style,
        hookLine: data.hookLine || prev.hookLine,
        caption: data.caption || prev.caption,
        firstComment: data.firstComment || prev.firstComment,
      }));
      setAiNotice(data.fallbackNotice || null);
      showToast(`Remixed to ${style}`);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not remix caption. Please try again.";
      setPostError(message);
    } finally {
      setIsRemixing(false);
    }
  };

  const handleGenerateWeek = async (params: {
    primaryNiche: string;
    language: LanguageOption;
    goal: string;
  }) => {
    setIsGeneratingWeek(true);
    setWeekError(null);
    try {
      const dayDates = getUpcomingDates();
      const response = await apiFetch("/api/generate-week", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...params, dayDates }),
      });
      const data = await readJson(response, "Could not create your 7-day plan.");
      if (!response.ok || data.error) {
        throw new Error(data.error || "Could not create your 7-day plan.");
      }
      const items: WeekDayPlan[] = (data.days || []).map(
        (d: Omit<WeekDayPlan, "id" | "status">, idx: number) => ({
          ...d,
          id: `week-${Date.now()}-${idx}`,
          status: idx === 0 ? "Ready" : "Idea",
        }),
      );
      if (items.length === 0) {
        throw new Error("Empty plan returned. Please try again.");
      }
      setWeeklyPlan(items);
      setWeekNotice(data.fallbackNotice || null);
      if (data.trendSummary) {
        setWeekTrendNote({
          summary: String(data.trendSummary),
          checkedAt: String(data.checkedAt || new Date().toISOString()),
          sources: Array.isArray(data.sources) ? data.sources : [],
        });
      }
      showToast("Trend-backed 7-day plan updated");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not generate weekly plan right now.";
      setWeekError(message);
    } finally {
      setIsGeneratingWeek(false);
    }
  };

  const handleSavePost = (postToSave: DailyPost) => {
    setSavedPosts((prev) => {
      const exists = prev.some((p) => p.id === postToSave.id);
      if (exists) {
        return prev.map((p) => (p.id === postToSave.id ? postToSave : p));
      }
      return [{ ...postToSave, status: postToSave.status || "Ready" }, ...prev];
    });
    showToast(isCurrentSaved ? "Saved post updated" : "Saved to your library");
  };

  const handleTogglePosted = (id: string) => {
    setSavedPosts((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, status: p.status === "Posted" ? "Ready" : "Posted" } : p,
      ),
    );
  };

  const handleDeletePost = (id: string) => {
    setSavedPosts((prev) => prev.filter((p) => p.id !== id));
    showToast("Removed from saved posts");
  };

  const handleCycleWeekStatus = (id: string) => {
    const order: PostStatus[] = ["Idea", "Ready", "Posted"];
    setWeeklyPlan((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const next = order[(order.indexOf(d.status) + 1) % order.length];
        return { ...d, status: next };
      }),
    );
  };

  const handleOpenDayInStudio = (day: WeekDayPlan) => {
    handleGeneratePost({
      niche: day.niche,
      language: currentPost.language,
      mood: currentPost.mood,
      format: day.format,
      customTopic: `${day.title} — ${day.hookLine}`,
      dayLabel: `${day.dayName} (${day.dateLabel})`,
    });
  };

  const handleNewRandomPost = () => {
    setActiveTab("today");
    handleGeneratePost({
      niche: currentPost.niche,
      language: currentPost.language,
      mood: currentPost.mood,
      format: currentPost.format,
      customTopic: "",
    });
  };

  // Once per day, when the app opens: run live trend research first, then
  // generate today's post automatically. Manual buttons still work as before.
  const dailyAutoRanRef = useRef(false);
  useEffect(() => {
    if (dailyAutoRanRef.current) return;
    dailyAutoRanRef.current = true;
    const today = new Date().toLocaleDateString("en-CA");
    try {
      if (localStorage.getItem(STORAGE_DAILY_AUTO_KEY) === today) return;
      // Mark before running so a retry/reload does not start the same run twice.
      localStorage.setItem(STORAGE_DAILY_AUTO_KEY, today);
    } catch {
      // If storage is blocked, still run once for this app open.
    }
    setActiveTab("today");
    void handleGeneratePost({
      niche: currentPost.niche,
      language: currentPost.language,
      mood: currentPost.mood,
      format: currentPost.format,
      customTopic: "",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen text-[#16131a] flex flex-col">
      {/* Top bar */}
      <header className="studio-glass sticky top-0 z-30 border-b border-[#16131a]/8">
        <div className="max-w-[1200px] mx-auto px-5 md:px-8 h-[68px] flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setActiveTab("today")}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group"
          >
            <span className="grid place-items-center w-9 h-9 rounded-xl bg-gradient-to-br from-[#d63a60] via-[#c83254] to-[#8f1d3f] text-white shadow-[0_8px_18px_-8px_rgba(168,37,67,0.8)] transition-transform duration-200 group-hover:scale-105">
              <Sparkles className="w-[18px] h-[18px]" />
            </span>
            <span className="text-left leading-none">
              <span className="block font-display text-[21px] font-semibold tracking-[-0.025em] text-[#16131a]">
                Roshni Studio
              </span>
              <span className="block text-[10px] font-medium tracking-[0.12em] uppercase text-[#8b8592] mt-1">
                Creator studio
              </span>
            </span>
          </button>

          <nav
            className="hidden md:flex items-center gap-1 p-1 rounded-full bg-white/70 border border-[#16131a]/8 shadow-[0_2px_10px_-6px_rgba(22,19,26,0.2)]"
            aria-label="Primary navigation"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`px-4 py-2 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? "bg-[#16131a] text-white shadow-[0_6px_14px_-8px_rgba(22,19,26,0.8)]"
                      : "text-[#615c69] hover:text-[#16131a] hover:bg-white/80"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowApiSettings(true)}
              aria-label="API Settings"
              title="API Settings"
              className="studio-btn-ghost grid place-items-center w-10 h-10 rounded-full cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={isGeneratingPost}
              onClick={handleNewRandomPost}
              className="studio-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 sm:px-5 py-2.5 text-[13px] font-semibold text-white disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isGeneratingPost ? "Generating..." : "New Post"}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-[1200px] mx-auto px-5 md:px-8 py-8 md:py-14 pb-28 md:pb-20">
        {activeTab === "today" && (
          <TodayStudio
            post={currentPost}
            isSaved={isCurrentSaved}
            isGenerating={isGeneratingPost}
            generationStage={generationStage}
            isCheckingTrends={isCheckingTrends}
            liveTrendPreview={liveTrendPreview}
            referenceImage={referenceImage}
            errorMessage={postError}
            onDismissError={() => setPostError(null)}
            noticeMessage={aiNotice}
            onDismissNotice={() => setAiNotice(null)}
            onSetReferenceImage={setReferenceImage}
            onCheckTrends={handleCheckTrends}
            onDiscoverIdeas={handleDiscoverIdeas}
            isDiscoveringIdeas={isDiscoveringIdeas}
            discoveredIdeas={discoveredIdeas}
            onGenerate={handleGeneratePost}
            onUpdatePost={(updated) => setCurrentPost(updated)}
            onSavePost={handleSavePost}
            onOpenEditor={(slideText) => {
              setEditorInitialText(slideText || currentPost.overlayText || currentPost.hookLine);
              setActiveTab("editor");
            }}
            onRemixCaption={handleRemixCaption}
            isRemixing={isRemixing}
            onUploadCustomPhoto={(dataUrl) =>
              setCurrentPost((prev) => ({ ...prev, customPhotoUrl: dataUrl }))
            }
            onShowToast={showToast}
          />
        )}

        {activeTab === "editor" && (
          <PhotoEditor
            post={currentPost}
            initialText={editorInitialText}
            onUploadCustomPhoto={(dataUrl) =>
              setCurrentPost((prev) => ({ ...prev, customPhotoUrl: dataUrl }))
            }
            onSelectPhotoKey={(key: PhotoKey) =>
              setCurrentPost((prev) => ({ ...prev, photoKey: key, customPhotoUrl: undefined }))
            }
            onUseAsReference={async (dataUrl, name) => {
              try {
                const payload = await resizeDataUrlToPayload(dataUrl, name);
                setReferenceImage(payload);
                setActiveTab("today");
                showToast("Reference loaded into Today's Studio");
              } catch (err) {
                showToast(
                  err instanceof Error ? err.message : "Could not load photo as reference",
                );
              }
            }}
            onShowToast={showToast}
          />
        )}

        {activeTab === "planner" && (
          <WeeklyPlanner
            plan={weeklyPlan}
            weekTrendNote={weekTrendNote}
            isGenerating={isGeneratingWeek}
            errorMessage={weekError}
            onDismissError={() => setWeekError(null)}
            noticeMessage={weekNotice}
            onDismissNotice={() => setWeekNotice(null)}
            onGenerateWeek={handleGenerateWeek}
            onCycleStatus={handleCycleWeekStatus}
            onOpenDayInStudio={handleOpenDayInStudio}
          />
        )}

        {activeTab === "instagram" && (
          <InstagramDesk
            defaultCaption={instagramCaption}
            defaultBestTime={currentPost.bestTime}
            onShowToast={showToast}
          />
        )}

        {activeTab === "saved" && (
          <SavedVault
            savedPosts={savedPosts}
            postedStreak={postedStreak}
            weekReadyCount={weekReadyCount}
            onTogglePosted={handleTogglePosted}
            onDeletePost={handleDeletePost}
            onLoadPost={(post) => {
              setCurrentPost(post);
              setActiveTab("today");
              showToast("Loaded into studio");
            }}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="hidden md:block border-t border-[#16131a]/8 bg-white/60 backdrop-blur-sm">
        <div className="max-w-[1200px] mx-auto px-8 py-7 flex items-center justify-between text-xs text-[#615c69]">
          <span className="flex items-center gap-2 font-display text-sm text-[#16131a]">
            <Sparkles className="w-3.5 h-3.5 text-[#c83254]" />
            Roshni Studio
          </span>
          <span>Daily viral post ideas, captions, and photo card exports saved locally on your device.</span>
        </div>
      </footer>

      {/* Mobile bottom navigation */}
      <nav
        className="md:hidden fixed bottom-3 inset-x-3 z-30 studio-glass rounded-2xl border border-[#16131a]/8 shadow-[0_18px_40px_-18px_rgba(22,19,26,0.45)] grid grid-cols-5 p-1.5"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                active ? "bg-[#16131a] text-white" : "text-[#615c69] hover:text-[#16131a]"
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? "text-[#ff8fa8]" : ""}`} />
              <span className="whitespace-nowrap">{item.id === "editor" ? "Editor" : item.id === "planner" ? "Plan" : item.id === "instagram" ? "Insta" : item.label}</span>
            </button>
          );
        })}
      </nav>

      <ApiSettingsModal
        open={showApiSettings}
        onClose={() => setShowApiSettings(false)}
        onShowToast={showToast}
      />

      {/* Toast confirmation */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-50 rounded-full bg-[#16131a] text-white pl-3 pr-4 py-2.5 text-xs font-medium shadow-[0_18px_40px_-16px_rgba(22,19,26,0.7)] whitespace-nowrap flex items-center gap-2"
        >
          <span className="grid place-items-center w-5 h-5 rounded-full bg-[#c83254]">
            <Sparkles className="w-3 h-3" />
          </span>
          {toast}
        </div>
      )}
    </div>
  );
}
