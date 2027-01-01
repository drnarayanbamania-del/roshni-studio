import { useState } from "react";
import { ArrowRight, ExternalLink, RefreshCw, Sparkles } from "lucide-react";
import { LANGUAGES, STARTER_PHOTOS } from "../data/studioData";
import type { LanguageOption, PostStatus, TrendSource, WeekDayPlan } from "../types";
import { ResilientImage } from "./ResilientImage";

interface WeeklyPlannerProps {
  plan: WeekDayPlan[];
  weekTrendNote: { summary: string; checkedAt: string; sources: TrendSource[] } | null;
  isGenerating: boolean;
  errorMessage: string | null;
  onDismissError: () => void;
  noticeMessage: string | null;
  onDismissNotice: () => void;
  onGenerateWeek: (params: {
    primaryNiche: string;
    language: LanguageOption;
    goal: string;
  }) => void;
  onCycleStatus: (id: string) => void;
  onOpenDayInStudio: (day: WeekDayPlan) => void;
}

const PLAN_VIBES = [
  "Mixed Lifestyle & Fashion",
  "Cafe, Soft Life & Routine",
  "Desi Glam & Ethnic Fits",
  "Relatable 20s & Career",
  "Travel, Weekend & Reels",
];

const GOALS = [
  "Grow followers & saves",
  "More comments & DMs",
  "Daily consistency streak",
  "Build aesthetic personal brand",
];

const STATUS_LABEL: Record<PostStatus, string> = {
  Idea: "Idea",
  Ready: "Ready to post",
  Posted: "Posted",
};

export function WeeklyPlanner({
  plan,
  weekTrendNote,
  isGenerating,
  errorMessage,
  onDismissError,
  noticeMessage,
  onDismissNotice,
  onGenerateWeek,
  onCycleStatus,
  onOpenDayInStudio,
}: WeeklyPlannerProps) {
  const [primaryNiche, setPrimaryNiche] = useState(PLAN_VIBES[0]);
  const [language, setLanguage] = useState<LanguageOption>("Hinglish");
  const [goal, setGoal] = useState(GOALS[0]);

  const readyCount = plan.filter((d) => d.status === "Ready").length;
  const postedCount = plan.filter((d) => d.status === "Posted").length;

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-[-0.03em] text-[#16131a]">
            7-Day Content Plan
          </h1>
          <p className="text-sm text-[#5c5c66] mt-1.5">
            Ek poora hafta pehle se sorted — har din ke liye alag format, hook, aur best timing.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-[#5c5c66] tabular-nums">
          <span>{readyCount} ready</span>
          <span aria-hidden="true">·</span>
          <span>{postedCount} posted</span>
        </div>
      </div>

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

      {/* Compact Planner Controls */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onGenerateWeek({ primaryNiche, language, goal });
        }}
        className="studio-card p-5 md:p-6 flex flex-col lg:flex-row lg:items-end gap-4"
      >
        <label className="flex-1 space-y-1.5">
          <span className="text-xs font-medium text-[#5c5c66]">Feed Theme</span>
          <select
            value={primaryNiche}
            onChange={(e) => setPrimaryNiche(e.target.value)}
            className="w-full h-10 rounded-lg border border-[#e4e4e8] bg-[#fafafa] px-3 text-sm text-[#141416] focus:outline-none focus:border-[#c83254]"
          >
            {PLAN_VIBES.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </label>

        <label className="flex-1 space-y-1.5">
          <span className="text-xs font-medium text-[#5c5c66]">Goal</span>
          <select
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            className="w-full h-10 rounded-lg border border-[#e4e4e8] bg-[#fafafa] px-3 text-sm text-[#141416] focus:outline-none focus:border-[#c83254]"
          >
            {GOALS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[#5c5c66]">Language</span>
          <div className="inline-flex items-center p-1 rounded-lg bg-[#f2f2f4] h-10">
            {LANGUAGES.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguage(lang)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

        <button
          type="submit"
          disabled={isGenerating}
          className="inline-flex items-center justify-center gap-2 h-10 rounded-lg bg-[#c83254] px-5 text-sm font-semibold text-white hover:bg-[#a82543] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isGenerating ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              Checking Trends...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Check Trends &amp; Plan Week
            </>
          )}
        </button>
      </form>

      {weekTrendNote && (
        <div className="studio-card p-5 md:p-6 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#141416]">
              Live Trends Applied to This Week
            </h2>
            <span className="text-xs text-[#5c5c66] tabular-nums">
              Checked {new Date(weekTrendNote.checkedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
            </span>
          </div>
          <p className="text-sm text-[#45454d] whitespace-pre-line leading-relaxed">
            {weekTrendNote.summary}
          </p>
          {weekTrendNote.sources.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
              <span className="text-xs font-medium text-[#5c5c66]">Sources:</span>
              {weekTrendNote.sources.map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#141416] underline decoration-[#c8c8d0] underline-offset-4 hover:text-[#c83254]"
                >
                  <span className="max-w-[180px] truncate">{src.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Editorial 7-Day Schedule List */}
      <div className="divide-y divide-[#e4e4e8] border-t border-b border-[#e4e4e8]">
        {plan.map((day) => {
          const photo = STARTER_PHOTOS[day.photoKey] || STARTER_PHOTOS.cafe;
          return (
            <article
              key={day.id}
              className="py-6 flex flex-col md:flex-row md:items-center gap-6"
            >
              <div className="flex items-center gap-4 md:w-52 shrink-0">
                <div className="w-16 h-20 rounded-lg overflow-hidden bg-[#f2f2f4] shrink-0">
                  <ResilientImage
                    src={photo.src}
                    alt={photo.label}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#141416] tabular-nums">
                    {day.dayName}
                  </p>
                  <p className="text-xs text-[#5c5c66] tabular-nums mt-0.5">{day.dateLabel}</p>
                  <p className="text-xs text-[#787882] mt-1">{day.format}</p>
                </div>
              </div>

              <div className="flex-1 min-w-0 space-y-1.5">
                <h2 className="font-display text-xl font-medium text-[#141416]">
                  {day.title}
                </h2>
                <p className="text-sm text-[#323238] leading-relaxed">{day.hookLine}</p>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5c5c66]">
                  <span>{day.niche}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{day.bestTime}</span>
                  <span aria-hidden="true">·</span>
                  <span>{day.hashtags.slice(0, 3).join(" ")}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onCycleStatus(day.id)}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    day.status === "Posted"
                      ? "border-[#141416] bg-[#141416] text-white"
                      : day.status === "Ready"
                        ? "border-[#c83254] bg-[#fcf1f4] text-[#9b203c]"
                        : "border-[#e4e4e8] bg-white text-[#5c5c66] hover:text-[#141416]"
                  }`}
                >
                  {STATUS_LABEL[day.status]}
                </button>

                <button
                  type="button"
                  onClick={() => onOpenDayInStudio(day)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4e4e8] bg-white px-3.5 py-2 text-xs font-semibold text-[#141416] hover:border-[#141416] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Write Post
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
