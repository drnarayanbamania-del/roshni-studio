export type PhotoKey = "cafe" | "street" | "ethnic" | "morning" | "sunset" | "travel";

export type LanguageOption = "Hinglish" | "English" | "Hindi";

export type PostFormat = "Photo Post" | "Reel" | "Carousel" | "Story Series";

export type PostStatus = "Idea" | "Ready" | "Posted";

export type ActiveTab = "today" | "editor" | "planner" | "instagram" | "saved";

export interface PhotoAsset {
  key: PhotoKey;
  label: string;
  locationLabel: string;
  src: string;
  alt: string;
  suggestedNiche: string;
  moodNote: string;
}

export interface PhotoGuide {
  outfit: string;
  pose: string;
  lighting: string;
  location: string;
  editingTip: string;
  imagePrompt: string;
}

export interface ReelIdea {
  audioVibe: string;
  duration: string;
  scenes: string[];
}

export interface VideoScriptScene {
  time: string;
  visual: string;
  voiceover: string;
  onScreenText: string;
  action: string;
}

export interface VideoScript {
  title: string;
  duration: string;
  hook: string;
  voiceover: string;
  scenes: VideoScriptScene[];
  bRoll: string[];
  audioSuggestion: string;
  callToAction: string;
  editingNotes: string;
}

export interface TrendSource {
  title: string;
  url: string;
}

export interface TrendInsights {
  summary: string;
  news?: string;
  trendingHooks: string[];
  whyItWorks: string;
  referenceBreakdown?: string;
  checkedAt: string;
  sources: TrendSource[];
}

export interface ReferenceImagePayload {
  dataUrl: string;
  base64: string;
  mimeType: string;
  name: string;
}

export interface DailyPost {
  id: string;
  createdAt: string;
  dateKey: string;
  title: string;
  hookLine: string;
  overlayText: string;
  caption: string;
  altCaption: string;
  hashtags: string[];
  firstComment: string;
  bestTime: string;
  photoKey: PhotoKey;
  customPhotoUrl?: string;
  niche: string;
  language: LanguageOption;
  mood: string;
  format: PostFormat;
  photoGuide: PhotoGuide;
  reelIdea: ReelIdea;
  videoScript?: VideoScript;
  storyIdeas: string[];
  carouselSlides: string[];
  trendInsights?: TrendInsights;
  referenceImageUrl?: string;
  status: PostStatus;
}

export interface WeekDayPlan {
  id: string;
  dayName: string;
  dateLabel: string;
  title: string;
  niche: string;
  format: PostFormat;
  hookLine: string;
  brief: string;
  bestTime: string;
  photoKey: PhotoKey;
  hashtags: string[];
  status: PostStatus;
}

export interface FilterPreset {
  id: string;
  name: string;
  brightness: number;
  contrast: number;
  saturate: number;
  sepia: number;
  warmth: number;
}

export interface CardPalette {
  id: string;
  name: string;
  bg: string;
  bgSecondary: string;
  text: string;
  muted: string;
  accent: string;
}
