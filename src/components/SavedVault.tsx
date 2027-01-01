import { useEffect, useState } from "react";
import { Check, Copy, Search, Trash2, X } from "lucide-react";
import { STARTER_PHOTOS } from "../data/studioData";
import type { DailyPost, PostStatus } from "../types";
import { ResilientImage } from "./ResilientImage";

interface SavedVaultProps {
  savedPosts: DailyPost[];
  postedStreak: number;
  weekReadyCount: number;
  onTogglePosted: (id: string) => void;
  onDeletePost: (id: string) => void;
  onLoadPost: (post: DailyPost) => void;
  onShowToast: (msg: string) => void;
}

type FilterOption = "All" | PostStatus;

export function SavedVault({
  savedPosts,
  postedStreak,
  weekReadyCount,
  onTogglePosted,
  onDeletePost,
  onLoadPost,
  onShowToast,
}: SavedVaultProps) {
  const [filter, setFilter] = useState<FilterOption>("All");
  const [query, setQuery] = useState("");
  const [activePost, setActivePost] = useState<DailyPost | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!activePost) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActivePost(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePost]);

  const filtered = savedPosts.filter((p) => {
    const matchFilter = filter === "All" || p.status === filter;
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.niche.toLowerCase().includes(q) ||
      p.caption.toLowerCase().includes(q);
    return matchFilter && matchQuery;
  });

  const postedCount = savedPosts.filter((p) => p.status === "Posted").length;

  const copyFull = async (post: DailyPost) => {
    try {
      await navigator.clipboard.writeText(`${post.caption}\n\n${post.hashtags.join(" ")}`);
      setCopiedId(post.id);
      onShowToast("Caption & hashtags copied");
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      onShowToast("Could not copy automatically");
    }
  };

  return (
    <div className="space-y-10">
      <div>
        <h1 className="font-display text-3xl md:text-4xl font-medium tracking-[-0.02em] text-[#141416]">
          Saved Posts
        </h1>
        <p className="text-sm text-[#5c5c66] mt-1.5">
          Your personal library of drafted captions, edited concepts, and published days.
        </p>
      </div>

      {/* Single hairline summary row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 border-t border-b border-[#e4e4e8] py-6">
        <div>
          <p className="text-xs text-[#5c5c66]">Saved Posts</p>
          <p className="font-display text-3xl font-medium text-[#141416] mt-1 tabular-nums">
            {savedPosts.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#5c5c66]">Marked Posted</p>
          <p className="font-display text-3xl font-medium text-[#141416] mt-1 tabular-nums">
            {postedCount}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#5c5c66]">Daily Streak</p>
          <p className="font-display text-3xl font-medium text-[#c83254] mt-1 tabular-nums">
            {postedStreak} {postedStreak === 1 ? "day" : "days"}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#5c5c66]">Week Planned Ready</p>
          <p className="font-display text-3xl font-medium text-[#141416] mt-1 tabular-nums">
            {weekReadyCount}
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 rounded-lg bg-[#f2f2f4]">
          {(["All", "Ready", "Posted"] as FilterOption[]).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setFilter(opt)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === opt
                  ? "bg-white text-[#141416] shadow-xs"
                  : "text-[#5c5c66] hover:text-[#141416]"
              }`}
            >
              {opt}
            </button>
          ))}
        </div>

        <label className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#787882] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search saved posts or niche..."
            className="w-full h-10 rounded-lg border border-[#e4e4e8] bg-white pl-9 pr-3 text-sm text-[#141416] placeholder:text-[#787882] focus:outline-none focus:border-[#c83254]"
          />
        </label>
      </div>

      {/* Saved Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#e4e4e8] bg-white px-6 py-16 text-center space-y-2">
          <p className="font-display text-xl text-[#141416]">No saved posts match yet</p>
          <p className="text-sm text-[#5c5c66]">
            Generate a daily post in Today&apos;s Studio and click Save Post to keep it here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {filtered.map((post) => {
            const photo = STARTER_PHOTOS[post.photoKey] || STARTER_PHOTOS.cafe;
            const imgSrc = post.customPhotoUrl || photo.src;
            return (
              <article
                key={post.id}
                className="flex flex-col rounded-2xl border border-[#e4e4e8] bg-white overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setActivePost(post)}
                  className="relative aspect-[4/5] w-full overflow-hidden bg-[#f2f2f4] cursor-pointer text-left group"
                >
                  <ResilientImage
                    src={imgSrc}
                    alt={post.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-5 pt-14">
                    <p className="font-display text-lg text-white leading-snug line-clamp-2">
                      {post.overlayText || post.title}
                    </p>
                  </div>
                </button>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5c5c66] tabular-nums">
                      <span>{post.niche}</span>
                      <span aria-hidden="true">·</span>
                      <span>{post.language}</span>
                      <span aria-hidden="true">·</span>
                      <span className={post.status === "Posted" ? "text-[#1f6f43] font-medium" : ""}>
                        {post.status}
                      </span>
                    </div>
                    <h2 className="font-display text-lg font-medium text-[#141416] leading-snug">
                      {post.title}
                    </h2>
                    <p className="text-sm text-[#45454d] line-clamp-2 leading-relaxed">
                      {post.caption}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#e4e4e8]">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onLoadPost(post)}
                        className="text-xs font-semibold text-[#c83254] hover:text-[#a82543] whitespace-nowrap cursor-pointer"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => onTogglePosted(post.id)}
                        className="text-xs font-medium text-[#5c5c66] hover:text-[#141416] whitespace-nowrap cursor-pointer"
                      >
                        {post.status === "Posted" ? "Unmark" : "Mark Posted"}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyFull(post)}
                        aria-label="Copy caption and hashtags"
                        className="p-1.5 text-[#5c5c66] hover:text-[#141416] cursor-pointer"
                      >
                        {copiedId === post.id ? (
                          <Check className="w-4 h-4 text-[#1f6f43]" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (activePost?.id === post.id) setActivePost(null);
                          onDeletePost(post.id);
                        }}
                        aria-label="Delete saved post"
                        className="p-1.5 text-[#5c5c66] hover:text-[#b42318] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Lightbox Detail Modal */}
      {activePost && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          onClick={() => setActivePost(null)}
          role="dialog"
          aria-modal="true"
          aria-label={activePost.title}
        >
          <div
            className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white grid grid-cols-1 md:grid-cols-12 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActivePost(null)}
              aria-label="Close preview"
              className="absolute right-4 top-4 z-10 inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/90 text-[#141416] hover:bg-white shadow-sm cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="md:col-span-6 bg-[#f2f2f4] min-h-[300px]">
              <ResilientImage
                src={activePost.customPhotoUrl || (STARTER_PHOTOS[activePost.photoKey] || STARTER_PHOTOS.cafe).src}
                alt={activePost.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="md:col-span-6 p-6 md:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#5c5c66] tabular-nums pr-8">
                  <span>{activePost.niche}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activePost.format}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activePost.dateKey}</span>
                </div>
                <h2 className="font-display text-2xl font-medium text-[#141416]">
                  {activePost.title}
                </h2>
                <p className="text-sm text-[#323238] whitespace-pre-line leading-relaxed">
                  {activePost.caption}
                </p>
                <p className="text-xs text-[#5c5c66] leading-relaxed">
                  {activePost.hashtags.join(" ")}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#e4e4e8]">
                <button
                  type="button"
                  onClick={() => copyFull(activePost)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#c83254] px-4 py-2 text-xs font-semibold text-white hover:bg-[#a82543] whitespace-nowrap cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Post
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLoadPost(activePost);
                    setActivePost(null);
                  }}
                  className="rounded-lg border border-[#e4e4e8] px-4 py-2 text-xs font-semibold text-[#141416] hover:bg-[#f2f2f4] whitespace-nowrap cursor-pointer"
                >
                  Open in Studio
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
