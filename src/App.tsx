/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Bookmark, SlidersHorizontal, Sparkles } from "lucide-react";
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
import { TodayStudio } from "./components/TodayStudio";
import { PhotoEditor } from "./components/PhotoEditor";
import { WeeklyPlanner } from "./components/WeeklyPlanner";
import { SavedVault } from "./components/SavedVault";

const STORAGE_CURRENT_KEY = "roshni_current_post_v1";
const STORAGE_SAVED_KEY = "roshni_saved_posts_v1";
const STORAGE_WEEK_KEY = "roshni_weekly_plan_v1";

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
  { id: "saved", label: "Saved", icon: Bookmark },
];

import { apiFetch } from "./utils/api";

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
    sources: TrendSource[];
    checkedAt: string;
  } | null>(null);
  const [discoveredIdeas, setDiscoveredIdeas] = useState<{
    niches: Array<{ name: string; audience: string; gap: string; competition: string; opportunity: string }>;
    ideas: Array<{ title: string; format: string; hook: string; visualConcept: string; captionAngle: string; audienceTrigger: string; researchConnection: string; evidenceLabel: string }>;
    originalityNote: string;
    research: { brief: string; sources: TrendSource[]; checkedAt: string };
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
  const [weekError, setWeekError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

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
          dayLabel: new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" }),
        }),
      });
      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || "Could not check live trends right now.");
      }
      setLiveTrendPreview({
        brief: data.brief,
        sources: Array.isArray(data.sources) ? data.sources : [],
        checkedAt: data.checkedAt || new Date().toISOString(),
      });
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
        body: JSON.stringify(params),
      });
      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || "Live research and idea discovery failed.");
      }
      if (!data.research?.brief || !Array.isArray(data.ideas) || !Array.isArray(data.niches)) {
        throw new Error("Research did not return a complete result. No ideas were accepted.");
      }
      setLiveTrendPreview({
        brief: data.research.brief,
        sources: Array.isArray(data.research.sources) ? data.research.sources : [],
        checkedAt: data.research.checkedAt || new Date().toISOString(),
      });
      setDiscoveredIdeas(data);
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
          dayLabel,
        }),
      });
      const trendData = await trendRes.json();
      if (!trendRes.ok || trendData.error) {
        throw new Error(trendData.error || "Failed to check live trends.");
      }
      setLiveTrendPreview({
        brief: trendData.brief,
        sources: Array.isArray(trendData.sources) ? trendData.sources : [],
        checkedAt: trendData.checkedAt || new Date().toISOString(),
      });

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
          trendSources: trendData.sources,
          trendCheckedAt: trendData.checkedAt,
          referenceImage: referenceImage
            ? { base64: referenceImage.base64, mimeType: referenceImage.mimeType }
            : null,
        }),
      });
      const data = await response.json();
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
      const data = await response.json();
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
      const data = await response.json();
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

  return (
    <div className="min-h-screen bg-[#fafafa] text-[#141416] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#fafafa]/95 backdrop-blur-sm border-b border-[#e4e4e8]">
        <div className="max-w-[1200px] mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab("today")}
            className="font-display text-xl font-semibold tracking-[-0.02em] text-[#141416] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Roshni Studio
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium"
            aria-label="Primary navigation"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    active
                      ? "text-[#141416] border-[#c83254]"
                      : "text-[#5c5c66] border-transparent hover:text-[#141416]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              disabled={isGeneratingPost}
              onClick={handleNewRandomPost}
              className="rounded-lg bg-[#c83254] px-4 py-2 text-xs font-semibold text-white hover:bg-[#a82543] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isGeneratingPost ? "Generating..." : "New Post"}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-[1200px] mx-auto px-5 md:px-8 py-8 md:py-12 pb-24 md:pb-16">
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
            onGenerateWeek={handleGenerateWeek}
            onCycleStatus={handleCycleWeekStatus}
            onOpenDayInStudio={handleOpenDayInStudio}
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

      {/* Quiet Editorial Footer */}
      <footer className="hidden md:block border-t border-[#e4e4e8] bg-white">
        <div className="max-w-[1200px] mx-auto px-8 py-6 flex items-center justify-between text-xs text-[#5c5c66]">
          <span className="font-display text-sm text-[#141416]">Roshni Studio</span>
          <span>Daily viral post ideas, captions, and photo card exports saved locally on your device.</span>
        </div>
      </footer>

      {/* Mobile Compact Bottom Navigation (<= 56px + 64px top = well under 15% cap on tall screens) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#e4e4e8] grid grid-cols-4 h-14"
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
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                active ? "text-[#c83254]" : "text-[#5c5c66]"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="whitespace-nowrap">{item.id === "editor" ? "Editor" : item.id === "planner" ? "Plan" : item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Subtle Toast Confirmation */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-lg bg-[#141416] text-white px-4 py-2.5 text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
