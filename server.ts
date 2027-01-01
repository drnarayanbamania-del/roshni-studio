import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_TEXT = "gemini-helium";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const app = express();
const allowedOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors({
  origin(origin, callback) {
    // Native Capacitor requests may omit Origin on some Android versions.
    const isLocalDevOrigin =
      process.env.NODE_ENV !== "production" && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || "");
    if (
      !origin ||
      origin === "capacitor://localhost" ||
      origin === "https://localhost" ||
      allowedOrigins.includes(origin) ||
      isLocalDevOrigin
    ) {
      callback(null, true);
      return;
    }
    callback(new Error("Origin is not allowed by CORS configuration."));
  },
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));
app.use(express.json({ limit: "6mb" }));

function parseGeminiError(error: unknown): { status: number; message: string } {
  const err = error as { status?: number; message?: string; code?: number };
  const rawMessage = err?.message || "Something went wrong while generating your content.";
  const status = Number(err?.status || err?.code || 500);

  if (
    rawMessage.includes("API_KEY_INVALID") ||
    rawMessage.includes("PERMISSION_DENIED") ||
    status === 403
  ) {
    return {
      status: 403,
      message: "Please set a valid GEMINI_API_KEY in the server environment (Render > Environment) and try again.",
    };
  }
  if (rawMessage.includes("second model")) {
    return { status: status >= 400 && status < 600 ? status : 500, message: rawMessage.split("\n")[0].slice(0, 320) };
  }
  if (rawMessage.includes("RESOURCE_EXHAUSTED") || status === 429) {
    const hasFallback = Boolean(process.env.OPENROUTER_API_KEY);
    return {
      status: 429,
      message: hasFallback
        ? "Gemini quota exhausted and the second model is temporarily unavailable. Please try again in a moment."
        : "Gemini quota exhausted and no second model is configured. Add OPENROUTER_API_KEY in Render environment.",
    };
  }
  if (status === 400 && rawMessage.toLowerCase().includes("api key")) {
    return {
      status: 400,
      message: "GEMINI_API_KEY is missing or invalid. Set it in the server environment (Render > Environment).",
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

function logServerError(label: string, error: unknown): void {
  const err = error as { status?: number; code?: number; message?: string };
  const status = Number(err?.status || err?.code || 500);
  const message = String(err?.message || "Unknown error").split("\n")[0].slice(0, 300);
  console.error(`${label}: status=${status} message=${message}`);
}

function safeJsonParse<T>(text: string | undefined, fallbackError: string): T {
  const trimmed = (text || "").trim();
  if (!trimmed) {
    throw new Error(fallbackError);
  }
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const fenced = trimmed.match(/```json\s*([\s\S]*?)\s*```/i);
    if (fenced && fenced[1]) {
      return JSON.parse(fenced[1]) as T;
    }
    const braced = trimmed.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (braced && braced[1]) {
      return JSON.parse(braced[1]) as T;
    }
    throw new Error(fallbackError);
  }
}

function isQuotaExhaustedError(error: unknown): boolean {
  const err = error as { status?: number; code?: number; message?: string };
  const status = Number(err?.status || err?.code || 0);
  const message = String(err?.message || "");
  return (
    status === 429 ||
    message.includes("RESOURCE_EXHAUSTED") ||
    message.includes("exceeded your current quota")
  );
}

function buildFallbackNotice(error: unknown): string {
  return isQuotaExhaustedError(error)
    ? "Gemini quota exhausted — shifted to second model (OpenRouter)."
    : "Gemini is unavailable right now — shifted to second model (OpenRouter).";
}

async function createWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const err = error as { status?: number; message?: string };
      const isTransient =
        err?.status === 503 ||
        err?.status === 500 ||
        (err?.message || "").toLowerCase().includes("timeout");
      if (!isTransient || attempt === maxRetries) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }
  }
  throw lastError;
}

/**
 * Gemini remains the primary model. OpenRouter's free-only router is used as
 * a text-generation fallback when Gemini generation is unavailable. Live trend
 * research is intentionally excluded: it requires Gemini's Google Search tool,
 * and we must never replace failed live research with invented trends.
 */
async function createWithProviderFallback(
  params: any,
): Promise<{ output_text: string; provider: "gemini" | "openrouter"; fallbackNotice?: string }> {
  try {
    const result = await createWithRetry(() => ai.interactions.create(params));
    const output = String(result?.output_text || "").trim();
    if (!output) throw new Error("Gemini returned an empty response.");
    return { output_text: output, provider: "gemini" };
  } catch (geminiError) {
    const openRouterKey = process.env.OPENROUTER_API_KEY;
    if (!openRouterKey) throw geminiError;

    const notice = buildFallbackNotice(geminiError);
    const failingStatus = Number((geminiError as { status?: number })?.status || 500);

    const inputParts: Array<{ type?: string; text?: string; mime_type?: string; data?: string }> =
      Array.isArray(params.input) ? params.input : [{ type: "text", text: String(params.input ?? "") }];
    const userContent: any[] = [];
    for (const part of inputParts) {
      if (part.type === "image" && part.data && part.mime_type) {
        userContent.push({
          type: "image_url",
          image_url: { url: `data:${part.mime_type};base64,${part.data}` },
        });
      } else if (part.text) {
        userContent.push({ type: "text", text: part.text });
      }
    }

    const schema = params.response_format?.schema;
    const schemaInstruction = schema
      ? `\n\nReturn ONLY valid JSON matching this JSON Schema. Do not include markdown fences:\n${JSON.stringify(schema)}`
      : "";
    const systemText = String(params.system_instruction || "You are a helpful assistant.");
    const messages: any[] = [
      { role: "system", content: systemText + schemaInstruction },
      { role: "user", content: userContent.length === 1 && userContent[0].type === "text" ? userContent[0].text : userContent },
    ];

    const model = process.env.OPENROUTER_FREE_MODEL || "openrouter/free";
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openRouterKey}`,
        "Content-Type": "application/json",
        "X-Title": "Roshni Studio",
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.7,
        max_tokens: 8192,
        reasoning: { effort: "low" },
        ...(schema ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: AbortSignal.timeout(120_000),
    });

    const payload = await response.json().catch(() => ({} as any));
    if (!response.ok) {
      const detail = payload?.error?.message || `OpenRouter returned HTTP ${response.status}`;
      const error = new Error(`Gemini quota/model issue and second model (OpenRouter) also failed: ${detail}`) as Error & { status?: number };
      error.status = failingStatus >= 400 && failingStatus < 600 ? failingStatus : response.status;
      throw error;
    }

    const content = payload?.choices?.[0]?.message?.content;
    const output = typeof content === "string"
      ? content.trim()
      : Array.isArray(content)
        ? content.map((item: any) => item?.text || "").join("\n").trim()
        : "";
    if (!output) {
      const error = new Error("Gemini quota/model issue and second model (OpenRouter) returned an empty response.") as Error & { status?: number };
      error.status = failingStatus;
      throw error;
    }
    console.warn(`[AI fallback] Gemini unavailable; generated with ${payload?.model || model}.`);
    return { output_text: output, provider: "openrouter", fallbackNotice: notice };
  }
}

const VALID_PHOTO_KEYS = ["cafe", "street", "ethnic", "morning", "sunset", "travel"] as const;

type TrendSource = { title: string; url: string };

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function extractUrlSources(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  }>;
}): TrendSource[] {
  const byUrl = new Map<string, TrendSource>();
  for (const step of interaction.steps ?? []) {
    if (step.type === "model_output") {
      for (const block of step.content ?? []) {
        if (block.type === "text") {
          for (const ann of block.annotations ?? []) {
            if (ann.type === "url_citation" && ann.url && isSafeHttpUrl(ann.url)) {
              if (!byUrl.has(ann.url)) {
                byUrl.set(ann.url, {
                  url: ann.url,
                  title: ann.title || new URL(ann.url).hostname.replace(/^www\./, ""),
                });
              }
            }
          }
        }
      }
    }
  }
  return Array.from(byUrl.values()).slice(0, 6);
}

function sanitizeReferenceImage(
  raw: unknown,
): { base64: string; mimeType: string } | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as { base64?: unknown; mimeType?: unknown };
  if (typeof candidate.base64 !== "string" || typeof candidate.mimeType !== "string") {
    return null;
  }
  const cleanMime = candidate.mimeType.trim().toLowerCase();
  if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(cleanMime)) {
    return null;
  }
  const cleanBase64 = candidate.base64.replace(/\s+/g, "");
  if (cleanBase64.length < 32 || cleanBase64.length > 4_800_000) {
    return null;
  }
  return {
    base64: cleanBase64,
    mimeType: cleanMime === "image/jpg" ? "image/jpeg" : cleanMime,
  };
}

type TrendResearchResult = {
  brief: string;
  news: string;
  githubTrends: string;
  youtubeTrends?: string;
  youtubeNotice?: string;
  sources: TrendSource[];
  checkedAt: string;
  provider: "gemini" | "openrouter";
  fallbackNotice?: string;
};

/** Pulls the dedicated "Trending & Viral News" section out of the research report. */
function extractNewsSection(brief: string): string {
  const heading = /(?:^|\n)[^\n]*(?:trending\s*(?:&|and)\s*viral\s*news)[^\n]*\n/i;
  const match = heading.exec(brief);
  if (!match) return "";
  const rest = brief.slice(match.index + match[0].length);
  const nextSection = /\n\s*(?:#{1,4}\s*)?(?:\*\*)?(?:[0-9]{1,2}[.)]\s*)?(?:\*\*)?(?:viral\s+(?:post|reel)|current\s+viral|post\s*(?:&|\/|and)\s*reel|visual\s+trends|image\s*(?:\/|and)\s*(?:photo|visual)|hooks\b|storytelling|emerging\s+sub|hashtags\b|relevant\s+hashtags)/i;
  const stop = rest.search(nextSection);
  return (stop === -1 ? rest : rest.slice(0, stop)).trim();
}

/** Pulls the dedicated "Trending GitHub Repos & Ideas" section out of the research report. */
function extractGithubSection(brief: string): string {
  const heading = /(?:^|\n)[^\n]*(?:trending\s*github\s*(?:repos(?:itories)?\s*)?(?:(?:&|and)\s*(?:content\s*)?ideas)?|github\s*trending)[^\n]*\n/i;
  const match = heading.exec(brief);
  if (!match) return "";
  const rest = brief.slice(match.index + match[0].length);
  const stop = rest.search(/\n\s*(?:#{1,4}\s*)?(?:\*\*)?(?:[0-9]{1,2}[.)]\s*)?(?:\*\*)?[A-Za-z]/);
  return (stop === -1 ? rest : rest.slice(0, stop)).trim();
}

type YouTubeVideo = {
  id: string;
  title: string;
  channel: string;
  url: string;
  views: number;
  publishedAt: string;
};

function formatViewCount(views: number): string {
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(views);
}

/**
 * Finds real recent popular YouTube videos/Shorts for the niche using the
 * YouTube Data API v3. Returns real titles, channels, view counts and links.
 */
async function runYoutubeVideoSearch(params: {
  niche: string;
  format: string;
  customTopic: string;
  apiKey: string;
}): Promise<{ videos: YouTubeVideo[]; text: string; notice?: string }> {
  const apiKey = (params.apiKey || process.env.YOUTUBE_API_KEY || "").trim();
  if (!apiKey) {
    return {
      videos: [],
      text: "",
      notice: "YouTube API key nahi hai. API Settings me YouTube Data API key add karo.",
    };
  }
  const query = [
    params.niche,
    params.customTopic,
    params.format === "Reel" ? "reel shorts" : "shorts",
    "India",
  ]
    .filter(Boolean)
    .join(" ")
    .slice(0, 120);
  try {
    const publishedAfter = new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString();
    const searchParams = new URLSearchParams({
      part: "snippet",
      type: "video",
      q: query,
      order: "viewCount",
      videoDuration: "short",
      regionCode: "IN",
      publishedAfter,
      maxResults: "10",
      key: apiKey,
    });
    const sRes = await fetch(`https://www.googleapis.com/youtube/v3/search?${searchParams.toString()}`, {
      signal: AbortSignal.timeout(20_000),
    });
    const sData = await sRes.json().catch(() => ({} as any));
    if (!sRes.ok) {
      throw new Error(sData?.error?.message || `YouTube returned HTTP ${sRes.status}`);
    }
    const ids: string[] = (Array.isArray(sData?.items) ? sData.items : [])
      .map((it: any) => String(it?.id?.videoId || ""))
      .filter(Boolean)
      .slice(0, 10);
    if (ids.length === 0) {
      return { videos: [], text: "", notice: "Is niche ke liye recent YouTube videos nahi mile." };
    }
    const vParams = new URLSearchParams({ part: "snippet,statistics", id: ids.join(","), key: apiKey });
    const vRes = await fetch(`https://www.googleapis.com/youtube/v3/videos?${vParams.toString()}`, {
      signal: AbortSignal.timeout(20_000),
    });
    const vData = await vRes.json().catch(() => ({} as any));
    if (!vRes.ok) {
      throw new Error(vData?.error?.message || `YouTube returned HTTP ${vRes.status}`);
    }
    const videos: YouTubeVideo[] = (Array.isArray(vData?.items) ? vData.items : [])
      .map((it: any): YouTubeVideo => ({
        id: String(it?.id || ""),
        title: String(it?.snippet?.title || "").slice(0, 140),
        channel: String(it?.snippet?.channelTitle || "").slice(0, 80),
        url: `https://www.youtube.com/watch?v=${it?.id || ""}`,
        views: Number(it?.statistics?.viewCount || 0),
        publishedAt: String(it?.snippet?.publishedAt || ""),
      }))
      .filter((v: YouTubeVideo) => v.id && v.title)
      .sort((a: YouTubeVideo, b: YouTubeVideo) => b.views - a.views)
      .slice(0, 8);
    if (videos.length === 0) return { videos: [], text: "" };
    const text = videos
      .map((v, idx) => {
        const date = v.publishedAt
          ? new Date(v.publishedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
          : "";
        return `${idx + 1}. ${v.title} — ${v.channel || "YouTube"} — ${formatViewCount(v.views)} views${date ? ` — ${date}` : ""} — ${v.url}`;
      })
      .join("\n");
    return { videos, text };
  } catch (err) {
    const message = err instanceof Error ? err.message : "YouTube search failed.";
    console.warn("[YouTube] search failed:", message.slice(0, 200));
    return { videos: [], text: "", notice: `YouTube search failed: ${message.slice(0, 160)}` };
  }
}

/**
 * Fetches real repos from github.com/trending (plain HTTP, no AI) so the GitHub
 * section is never empty or invented when the AI report skips it.
 */
async function fetchGithubTrending(limit = 8): Promise<string> {
  try {
    const res = await fetch("https://github.com/trending?since=daily", {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; RoshniStudio/1.0)", Accept: "text/html" },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return "";
    const html = await res.text();
    const items: string[] = [];
    const articleRe = /<article[^>]*class="[^"]*Box-row[^"]*"[^>]*>([\s\S]*?)<\/article>/g;
    let m: RegExpExecArray | null;
    while ((m = articleRe.exec(html)) && items.length < limit) {
      const block = m[1];
      const linkMatch = block.match(/href="\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)"/);
      if (!linkMatch) continue;
      const full = linkMatch[1];
      if (full.startsWith("sponsors/")) continue;
      const descMatch = block.match(/<p[^>]*>([\s\S]*?)<\/p>/);
      let desc = descMatch
        ? descMatch[1]
            .replace(/<[^>]+>/g, " ")
            .replace(/&amp;/g, "&")
            .replace(/\s+/g, " ")
            .trim()
        : "";
      desc = desc
        .replace(/^Star\s+/i, "")
        .replace(new RegExp(`^${full.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace("/", "\\s*\\/\\s*")}\\s*`, "i"), "")
        .slice(0, 180)
        .trim();
      items.push(`- ${full}${desc ? ` — ${desc}` : ""} — https://github.com/${full}`);
    }
    return items.join("\n");
  } catch {
    return "";
  }
}

function extractUrlsFromText(text: string): TrendSource[] {
  const byUrl = new Map<string, TrendSource>();
  const regex = /https?:\/\/[^\s)\]"'<>]+/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text))) {
    const url = match[0].replace(/[.,;:!?]+$/, "");
    if (isSafeHttpUrl(url) && !byUrl.has(url)) {
      byUrl.set(url, { url, title: new URL(url).hostname.replace(/^www\./, "") });
    }
  }
  return Array.from(byUrl.values()).slice(0, 6);
}

/**
 * Second-model fallback for live research. It uses OpenRouter's web-search
 * server tool so every trend claim still comes from real search sources.
 * If no source links come back, the request fails closed (no invented trends).
 */
async function runOpenRouterResearch(
  params: { niche: string; format: string; language: string; customTopic: string; dayLabel: string },
  prompt: string,
  geminiError: unknown,
): Promise<TrendResearchResult> {
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  const failingStatus = Number((geminiError as { status?: number })?.status || 500);
  const fail = (detail: string): Error => {
    const error = new Error(
      `${isQuotaExhaustedError(geminiError) ? "Gemini quota exhausted" : "Gemini unavailable"} and second model research (OpenRouter) also failed: ${detail}`,
    ) as Error & { status?: number };
    error.status = failingStatus >= 400 && failingStatus < 600 ? failingStatus : 502;
    return error;
  };
  if (!openRouterKey) throw fail("OPENROUTER_API_KEY is not set.");

  const model =
    process.env.OPENROUTER_RESEARCH_MODEL || process.env.OPENROUTER_FREE_MODEL || "openrouter/free";
  // Free models are slow and can return empty replies, so try twice with a focused search plan.
  const fallbackInput = `${prompt}\n\nIMPORTANT FOR WEB SEARCH BUDGET: Make at most TWO web searches. Search 1: current news and trends for this niche (last 7-14 days, India). Search 2: GitHub Trending (github.com/trending) for relevant open-source repos. Then write the report from those results. Keep the whole report under 1100 words. Always include the real source URLs you used.`;

  let lastError = "OpenRouter returned an empty response.";
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    let response: Response;
    try {
      response = await fetch("https://openrouter.ai/api/v1/responses", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openRouterKey}`,
          "Content-Type": "application/json",
          "X-Title": "Roshni Studio",
        },
        body: JSON.stringify({
          model,
          instructions:
            "You are a live social-media trend intelligence researcher. You MUST use the web search tool, prioritize recent dated sources and publicly accessible examples, and clearly separate observed evidence from your own analysis. Never invent view counts, engagement metrics, viral status, audio names, news, or source URLs. Start with a 'TRENDING & VIRAL NEWS' section of verified recent news, and include a 'TRENDING GITHUB REPOS & IDEAS' section from real GitHub Trending repositories. Research both post/reel concepts AND image/visual ideas. Focus on India unless the user specifies otherwise. Always cite the real source URLs you used.",
          input: fallbackInput,
          tools: [
            {
              type: "openrouter:web_search",
              parameters: { max_results: 4, max_total_results: 10, max_uses: 2 },
            },
          ],
          reasoning: { effort: "low" },
          max_output_tokens: 8000,
        }),
        signal: AbortSignal.timeout(140_000),
      });
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Network error while calling OpenRouter.";
      continue;
    }

    const data = await response.json().catch(() => ({} as any));
    if (!response.ok) {
      lastError = data?.error?.message || `OpenRouter returned HTTP ${response.status}`;
      if (response.status === 401 || response.status === 403) break;
      continue;
    }

    let brief = "";
    const byUrl = new Map<string, TrendSource>();
    const addSource = (rawUrl: unknown, rawTitle?: unknown) => {
      if (typeof rawUrl !== "string" || !isSafeHttpUrl(rawUrl) || byUrl.has(rawUrl)) return;
      let title = typeof rawTitle === "string" && rawTitle.trim() ? rawTitle.trim() : "";
      if (!title) title = new URL(rawUrl).hostname.replace(/^www\./, "");
      byUrl.set(rawUrl, { url: rawUrl, title: title.slice(0, 120) });
    };

    const output = Array.isArray(data?.output) ? data.output : [];
    for (const item of output) {
      if (item?.type === "openrouter:web_search") {
        for (const wsSrc of Array.isArray(item?.action?.sources) ? item.action.sources : []) {
          addSource(wsSrc?.url, wsSrc?.title);
        }
      }
      if (!item || item.type !== "message" || !Array.isArray(item.content)) continue;
      for (const part of item.content) {
        const partText = typeof part?.text === "string" ? part.text : "";
        if (partText) brief += (brief ? "\n" : "") + partText;
        for (const ann of Array.isArray(part?.annotations) ? part.annotations : []) {
          if (ann?.type === "url_citation") {
            addSource(ann.url_citation?.url ?? ann.url, ann.url_citation?.title ?? ann.title);
          }
        }
      }
    }
    if (!brief.trim()) brief = String(data?.output_text || "").trim();
    brief = brief.trim();
    for (const src of extractUrlsFromText(brief)) addSource(src.url, src.title);

    if (!brief) {
      console.warn(
        "[OpenRouter research] empty response:",
        JSON.stringify({
          model: data?.model,
          status: data?.status,
          incomplete: data?.incomplete_details,
          items: (Array.isArray(data?.output) ? data.output : []).map((i: any) => i?.type),
          usage: data?.usage,
        }).slice(0, 700),
      );
      lastError = "OpenRouter returned an empty response.";
      continue;
    }
    const sources = Array.from(byUrl.values()).slice(0, 6);
    if (sources.length === 0) {
      lastError = "no verified source links were returned.";
      continue;
    }

    console.warn(`[AI fallback] Gemini unavailable; live research done with ${data?.model || model}.`);
    return {
      brief,
      news: extractNewsSection(brief),
      githubTrends: extractGithubSection(brief) || (await fetchGithubTrending()),
      sources,
      checkedAt: new Date().toISOString(),
      provider: "openrouter",
      fallbackNotice: buildFallbackNotice(geminiError),
    };
  }
  throw fail(lastError);
}

async function runTrendResearch(params: {
  niche: string;
  format: string;
  language: string;
  customTopic: string;
  dayLabel: string;
  youtubeApiKey?: string;
}): Promise<TrendResearchResult> {
  const year = new Date().getFullYear();
  const monthYear = new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  const topicFragment = params.customTopic ? ` related to "${params.customTopic}"` : "";

  const researchPrompt = `Search the live web for current Instagram/social content trends and trending news in ${monthYear} (${year}) for the "${params.niche}" niche and "${params.format}" format${topicFragment}.
Research before recommending anything. Return a compact evidence-led report with EXACTLY these numbered sections, using these section titles:
1. TRENDING & VIRAL NEWS: list 4-6 real news headlines, launches, events, or moments from the last 7-14 days that people in this niche/audience are actively talking about. For each item give the date, a one-line summary, why it matters for content, and a real source link. Only include news you actually found in search. Never invent news or links.
2. VIRAL POST & REEL PATTERNS: current viral/high-performing post and Reel patterns, with examples where publicly discoverable.
3. VISUAL TRENDS: current image/photo/carousel visual trends: composition, colors, lighting, styling, text overlays and design direction.
4. HOOKS & STORYTELLING: hooks, storytelling structures and comment/save/share triggers being used.
5. EMERGING SUB-NICHES: emerging sub-niches and underserved audience questions/content gaps.
6. HASHTAGS & AUDIO: relevant hashtags or audio moods only when verified by current sources; do not invent exact trending audio.
7. TRENDING GITHUB REPOS & IDEAS: check GitHub Trending (github.com/trending) and search GitHub for 3-5 currently trending open-source repositories relevant to this niche, creator tools, AI image/video tools, or viral content workflows. For each repo give the real repo name, real github.com URL, one line on what it does, and one content/video/photo idea angle we can borrow from it for this niche. Never invent repositories, star counts, or links.
For each claim, distinguish verified source evidence from your interpretation. Mention dates/time window when available. Do not claim a post is viral or provide metrics unless the source supports it. If evidence is limited, say so explicitly. Keep the report practical and include clickable source citations.`;

  let interaction: Awaited<ReturnType<typeof ai.interactions.create>>;
  try {
    interaction = await createWithRetry(() =>
      ai.interactions.create({
      model: MODEL_TEXT,
      system_instruction:
        "You are a live social-media trend intelligence researcher. You MUST use Google Search, prioritize recent dated sources and publicly accessible examples, and clearly separate observed evidence from your own analysis. Never invent view counts, engagement metrics, viral status, audio names, news, or source URLs. Start with a 'TRENDING & VIRAL NEWS' section of verified recent news, and include a 'TRENDING GITHUB REPOS & IDEAS' section from real GitHub Trending repositories. Research both post/reel concepts AND image/visual ideas. Focus on India unless the user specifies otherwise.",
        input: researchPrompt,
        tools: [{ type: "google_search" }],
        generation_config: { thinking_level: "low" },
        store: false,
      }),
    );
  } catch (geminiError) {
    if (!process.env.OPENROUTER_API_KEY) throw geminiError;
    const fallbackResult = await runOpenRouterResearch(params, researchPrompt, geminiError);
    const yt = await runYoutubeVideoSearch({
      niche: params.niche,
      format: params.format,
      customTopic: params.customTopic,
      apiKey: params.youtubeApiKey || "",
    });
    return { ...fallbackResult, youtubeTrends: yt.text, youtubeNotice: yt.notice };
  }

  const brief = (interaction.output_text || "").trim();
  const sources = extractUrlSources(interaction as Parameters<typeof extractUrlSources>[0]);
  if (!brief) {
    throw new Error("Live trend research returned no usable findings. No niche or content ideas were generated. Please retry research.");
  }
  const yt = await runYoutubeVideoSearch({
    niche: params.niche,
    format: params.format,
    customTopic: params.customTopic,
    apiKey: params.youtubeApiKey || "",
  });
  return {
    brief,
    news: extractNewsSection(brief),
    githubTrends: extractGithubSection(brief) || (await fetchGithubTrending()),
    youtubeTrends: yt.text,
    youtubeNotice: yt.notice,
    sources,
    checkedAt: new Date().toISOString(),
    provider: "gemini",
  };
}

app.post("/api/research-trends", async (req, res) => {
  try {
    const {
      niche = "Cafe & Lifestyle",
      format = "Photo Post",
      language = "Hinglish",
      customTopic = "",
      dayLabel = "Today",
      youtubeApiKey = "",
    } = req.body ?? {};

    const result = await runTrendResearch({
      niche: String(niche).slice(0, 80),
      format: String(format).slice(0, 40),
      language: String(language).slice(0, 30),
      customTopic: String(customTopic).slice(0, 220),
      dayLabel: String(dayLabel).slice(0, 60),
      youtubeApiKey: String(youtubeApiKey).slice(0, 120),
    });

    res.json(result);
  } catch (error) {
    logServerError("research-trends error", error);
    const { status, message } = parseGeminiError(error);
    res.status(status).json({ error: message });
  }
});


app.post("/api/discover-ideas", async (req, res) => {
  try {
    const {
      niche = "Lifestyle & Fashion",
      format = "Mixed social content",
      language = "Hinglish",
      customTopic = "",
      youtubeApiKey = "",
    } = req.body ?? {};

    const cleanNiche = String(niche).slice(0, 80);
    const cleanFormat = String(format).slice(0, 50);
    const cleanLanguage = String(language).slice(0, 30);
    const cleanTopic = String(customTopic).slice(0, 180);
    const cleanYoutubeKey = String(youtubeApiKey).slice(0, 120);

    // Mandatory gate: live Google Search research runs before any niche or idea generation.
    const research = await runTrendResearch({
      niche: cleanNiche,
      format: cleanFormat,
      language: cleanLanguage,
      customTopic: cleanTopic,
      dayLabel: "Niche and idea discovery",
      youtubeApiKey: cleanYoutubeKey,
    });

    const languageRule =
      cleanLanguage === "Hindi"
        ? "Write niche names and ideas in natural Hindi (Devanagari), with clear English visual-production notes."
        : cleanLanguage === "English"
          ? "Write in clear, concise English."
          : "Write in natural Indian Hinglish (Roman script), with clear English visual-production notes.";

    const interaction = await createWithProviderFallback({
        model: MODEL_TEXT,
        system_instruction: `You are a rigorous social content strategist. Generate new niche opportunities and original post/image ideas ONLY from the supplied live research. ${languageRule} Do not claim guaranteed virality. Do not invent metrics, examples, sources, or trending audio. Mark each idea as evidence-backed or an informed creative hypothesis. Avoid copying an existing creator's post.`,
        input: `LIVE RESEARCH (must be the basis for every recommendation):
${research.brief}

Current niche: ${cleanNiche}
Preferred format: ${cleanFormat}
Optional topic/context: ${cleanTopic || "None"}

Generate:
- 3 niche/sub-niche opportunities, each with target audience, observed demand/content gap, competition note, and why it may be worth testing.
- 6 original content ideas. Include a mix of post, Reel, carousel and image concepts.
- For each idea include title, format, hook, visual/image concept, caption angle, audience trigger, research connection, and evidence label ("Source-backed pattern" or "Creative hypothesis").
- Add a short originality note. Keep source-backed observations separate from creative extrapolations.
Never make up engagement figures or call a concept viral without evidence.`,
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              niches: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    audience: { type: "string" },
                    gap: { type: "string" },
                    competition: { type: "string" },
                    opportunity: { type: "string" },
                  },
                  required: ["name", "audience", "gap", "competition", "opportunity"],
                },
              },
              ideas: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    format: { type: "string" },
                    hook: { type: "string" },
                    visualConcept: { type: "string" },
                    captionAngle: { type: "string" },
                    audienceTrigger: { type: "string" },
                    researchConnection: { type: "string" },
                    evidenceLabel: { type: "string" },
                  },
                  required: ["title", "format", "hook", "visualConcept", "captionAngle", "audienceTrigger", "researchConnection", "evidenceLabel"],
                },
              },
              originalityNote: { type: "string" },
            },
            required: ["niches", "ideas", "originalityNote"],
          },
        },
      });

    const result = safeJsonParse<{
      niches: Array<Record<string, unknown>>;
      ideas: Array<Record<string, unknown>>;
      originalityNote: string;
    }>(interaction.output_text, "Could not generate research-backed niche and idea suggestions.");

    res.json({
      ...result,
      aiProvider: interaction.provider,
      fallbackNotice:
        Array.from(new Set([research.fallbackNotice, interaction.fallbackNotice].filter(Boolean))).join(" ") || undefined,
      research: {
        brief: research.brief,
        news: research.news,
        githubTrends: research.githubTrends,
        youtubeTrends: research.youtubeTrends || "",
        youtubeNotice: research.youtubeNotice,
        sources: research.sources,
        checkedAt: research.checkedAt,
      },
    });
  } catch (error) {
    logServerError("discover-ideas error", error);
    const { status, message } = parseGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/generate-post", async (req, res) => {
  try {
    const {
      niche = "Lifestyle & Cafe",
      language = "Hinglish",
      mood = "Witty & Relatable",
      format = "Photo Post",
      customTopic = "",
      dayLabel = "Today",
      referenceImage = null,
      trendBrief = "",
      trendNews = "",
      trendVideos = "",
      trendSources = [],
      trendCheckedAt = "",
    } = req.body ?? {};

    const cleanNiche = String(niche).slice(0, 80);
    const cleanLanguage = String(language).slice(0, 30);
    const cleanMood = String(mood).slice(0, 60);
    const cleanFormat = String(format).slice(0, 40);
    const cleanTopic = String(customTopic).slice(0, 220);
    const cleanDay = String(dayLabel).slice(0, 60);
    const cleanRef = sanitizeReferenceImage(referenceImage);

    // Always verify live trends first before creating any post or photo direction
    let activeTrendBrief = typeof trendBrief === "string" ? trendBrief.trim().slice(0, 12000) : "";
    let activeSources: TrendSource[] = Array.isArray(trendSources)
      ? trendSources
          .filter(
            (s): s is TrendSource =>
              Boolean(s) &&
              typeof s.url === "string" &&
              isSafeHttpUrl(s.url) &&
              typeof s.title === "string",
          )
          .slice(0, 6)
      : [];
    let checkedAt =
      typeof trendCheckedAt === "string" && trendCheckedAt.trim()
        ? trendCheckedAt.trim()
        : new Date().toISOString();
    let researchNotice: string | undefined;
    let activeTrendNews = typeof trendNews === "string" ? trendNews.trim().slice(0, 1800) : "";
    let activeTrendVideos = typeof trendVideos === "string" ? trendVideos.trim().slice(0, 3000) : "";

    if (!activeTrendBrief) {
      const researched = await runTrendResearch({
        niche: cleanNiche,
        format: cleanFormat,
        language: cleanLanguage,
        customTopic: cleanTopic,
        dayLabel: cleanDay,
      });
      activeTrendBrief = researched.brief;
      activeTrendNews = researched.news;
      activeTrendVideos = researched.youtubeTrends || "";
      activeSources = researched.sources;
      checkedAt = researched.checkedAt;
      researchNotice = researched.fallbackNotice;
    }

    const languageRule =
      cleanLanguage === "Hinglish"
        ? "Write captions, hooks, overlayText, firstComment, trendingHooks, and storyIdeas in natural, breezy Gen-Z Indian Hinglish (Roman script, like how a stylish 23-year-old girl from Mumbai/Delhi/Jaipur talks — warm, sharp, never cringe or robotic). Keep photoGuide fields and trendInsights.summary/whyItWorks/referenceBreakdown in clear easy English."
        : cleanLanguage === "Hindi"
          ? "Write captions, hooks, overlayText, firstComment, trendingHooks, and storyIdeas in natural modern Hindi (Devanagari script, friendly and aesthetic, never overly formal). Keep photoGuide fields in clear English."
          : "Write all content in crisp, effortless modern English with relatable 23-year-old creator energy.";

    const systemInstruction = `You are a top Instagram creative director helping a stylish, relatable 23-year-old Indian woman build an organic, viral Instagram presence.
You have already checked live trending ideas, trending/viral news, trending GitHub repo ideas, and high-view formats below — weave those trend insights, news angles, and GitHub-inspired ideas naturally into the hook, format, caption pacing, photo direction, hashtags, and reel script.
You must ALWAYS produce BOTH: (A) one complete photo post kit (caption, photoGuide, imagePrompt, hashtags) AND (B) one complete Reel/video script (videoScript with a full spoken voiceover, second-by-second scenes, on-screen text, b-roll, audio suggestion, editing notes and call to action).
${cleanRef ? "The user also attached a REFERENCE IMAGE. Study its exact outfit aesthetic, color palette, lighting mood, camera framing, background vibe, and pose energy. Adapt the new post's photoGuide and photoGuide.imagePrompt to capture that same winning visual DNA while keeping it fresh, original, and aligned with the live trends." : ""}
Avoid cheesy clichés, avoid excessive emojis (at most 1-2 tasteful emojis in the caption), and never use hashtags inside the caption body itself (put them in the hashtags array).
Make the photoGuide ultra-practical for shooting on a smartphone, plus include one rich copy-paste AI image generation prompt in photoGuide.imagePrompt.
${languageRule}`;

    const textPrompt = `Create one complete daily viral Instagram post kit for ${cleanDay}.
Niche: ${cleanNiche}
Mood / Tone: ${cleanMood}
Post Format: ${cleanFormat}
${cleanTopic ? `Specific Idea / Context: ${cleanTopic}` : "Pick a fresh, timely, high-save angle that resonates with women in their early 20s."}

TRENDING & VIRAL NEWS TO USE (verified live search findings):
${activeTrendNews || "See the live research report below for the trending news section."}

TRENDING YOUTUBE VIDEOS & SHORTS (real recent videos with view counts):
${activeTrendVideos || "No YouTube video data was provided."}

LIVE TRENDING IDEAS & VIEW INSIGHTS TO APPLY:
${activeTrendBrief}

Generate BOTH a complete photo post kit AND a complete Reel/video script grounded in this research. The Reel script must be ready to shoot and narrate: include a 3-second hook, full voiceover wording in the chosen language, time-stamped scenes, on-screen text, b-roll shots, audio vibe, edit notes and CTA.

${cleanRef ? "A reference image is attached above/alongside. Analyze its outfit, colors, pose, lighting, and mood carefully, fill trendInsights.referenceBreakdown clearly, and mirror its aesthetic in photoGuide and photoGuide.imagePrompt." : "No reference image was attached; set trendInsights.referenceBreakdown to an empty string."}

Choose photoKey as the single best match from: "cafe", "street", "ethnic", "morning", "sunset", "travel".`;

    const inputPayload = cleanRef
      ? [
          {
            type: "image" as const,
            mime_type: cleanRef.mimeType,
            data: cleanRef.base64,
          },
          {
            type: "text" as const,
            text: textPrompt,
          },
        ]
      : textPrompt;

    const interaction = await createWithProviderFallback({
        model: MODEL_TEXT,
        system_instruction: systemInstruction,
        input: inputPayload,
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: { type: "string", description: "Short editorial title (3-6 words)." },
              hookLine: { type: "string", description: "Scroll-stopping opening hook (6-12 words)." },
              overlayText: { type: "string", description: "Aesthetic text to stamp on the photo (3-7 words)." },
              caption: { type: "string", description: "Full ready-to-post Instagram caption with clean line breaks, no hashtags." },
              altCaption: { type: "string", description: "Short cool-girl 1-line alternative caption." },
              hashtags: {
                type: "array",
                items: { type: "string" },
                description: "12 curated Instagram hashtags without spaces, each starting with #.",
              },
              firstComment: { type: "string", description: "Engaging question to pin as the first comment." },
              bestTime: { type: "string", description: "Best IST posting window, e.g. 6:30 PM - 8:00 PM IST." },
              photoKey: {
                type: "string",
                enum: [...VALID_PHOTO_KEYS],
                description: "Closest matching starter aesthetic photo.",
              },
              photoGuide: {
                type: "object",
                properties: {
                  outfit: { type: "string" },
                  pose: { type: "string" },
                  lighting: { type: "string" },
                  location: { type: "string" },
                  editingTip: { type: "string" },
                  imagePrompt: { type: "string", description: "Detailed photorealistic prompt usable in any AI image generator." },
                },
                required: ["outfit", "pose", "lighting", "location", "editingTip", "imagePrompt"],
              },
              reelIdea: {
                type: "object",
                properties: {
                  audioVibe: { type: "string" },
                  duration: { type: "string" },
                  scenes: {
                    type: "array",
                    items: { type: "string" },
                    description: "3-4 quick shot-by-shot clips for a 10-15s Reel.",
                  },
                },
                required: ["audioVibe", "duration", "scenes"],
              },
              storyIdeas: {
                type: "array",
                items: { type: "string" },
                description: "2 interactive Story sticker ideas (poll, slider, or question box).",
              },
              carouselSlides: {
                type: "array",
                items: { type: "string" },
                description: "4 concise punchy texts for carousel quote cards.",
              },
              trendSummary: {
                type: "string",
                description: "1-2 sentences explaining the exact current trend angle used in this post.",
              },
              trendingHooks: {
                type: "array",
                items: { type: "string" },
                description: "3 alternate high-view hook lines inspired by the live trend research.",
              },
              whyItWorks: {
                type: "string",
                description: "Short practical explanation of why this trend gets views and saves.",
              },
              referenceBreakdown: {
                type: "string",
                description: "Short breakdown of the uploaded reference image aesthetic applied to this post, or empty string if none.",
              },
              videoScript: {
                type: "object",
                description: "Complete Reel/video script ready to shoot and narrate.",
                properties: {
                  title: { type: "string", description: "Working title of the Reel/video." },
                  duration: { type: "string", description: "Target total duration, e.g. 30-40 seconds." },
                  hook: { type: "string", description: "Spoken + on-screen hook for the first 3 seconds." },
                  voiceover: {
                    type: "string",
                    description: "Full spoken voiceover script in the chosen language, with natural pauses/line breaks.",
                  },
                  scenes: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        time: { type: "string", description: "Time range, e.g. 0-3s." },
                        visual: { type: "string", description: "What the camera shows / what she does." },
                        voiceover: { type: "string", description: "Exact words spoken in this scene." },
                        onScreenText: { type: "string", description: "Text overlay for this scene." },
                        action: { type: "string", description: "Camera move, cut or transition." },
                      },
                      required: ["time", "visual", "voiceover", "onScreenText", "action"],
                    },
                  },
                  bRoll: {
                    type: "array",
                    items: { type: "string" },
                    description: "4-6 supporting b-roll shots to cut in.",
                  },
                  audioSuggestion: { type: "string", description: "Music/audio mood or verified trending audio type." },
                  callToAction: { type: "string", description: "Ending CTA to drive comments/saves/follows." },
                  editingNotes: { type: "string", description: "Pacing, captions, transitions and color edit tips." },
                },
                required: [
                  "title",
                  "duration",
                  "hook",
                  "voiceover",
                  "scenes",
                  "bRoll",
                  "audioSuggestion",
                  "callToAction",
                  "editingNotes",
                ],
              },
            },
            required: [
              "title",
              "hookLine",
              "overlayText",
              "caption",
              "altCaption",
              "hashtags",
              "firstComment",
              "bestTime",
              "photoKey",
              "photoGuide",
              "reelIdea",
              "storyIdeas",
              "carouselSlides",
              "trendSummary",
              "trendingHooks",
              "whyItWorks",
              "referenceBreakdown",
              "videoScript",
            ],
          },
        },
      });

    const parsed = safeJsonParse<Record<string, unknown>>(
      interaction.output_text,
      "Unable to parse the generated post. Please try again.",
    );

    const { trendSummary, trendingHooks, whyItWorks, referenceBreakdown, ...postFields } = parsed;

    res.json({
      aiProvider: interaction.provider,
      fallbackNotice:
        Array.from(new Set([researchNotice, interaction.fallbackNotice].filter(Boolean))).join(" ") || undefined,
      post: {
        ...postFields,
        niche: cleanNiche,
        language: cleanLanguage,
        mood: cleanMood,
        format: cleanFormat,
        photoKey: VALID_PHOTO_KEYS.includes(postFields.photoKey as (typeof VALID_PHOTO_KEYS)[number])
          ? postFields.photoKey
          : "cafe",
        trendInsights: {
          summary: String(trendSummary || ""),
          news: activeTrendNews || undefined,
          trendingHooks: Array.isArray(trendingHooks)
            ? trendingHooks.map((h) => String(h)).slice(0, 3)
            : [],
          whyItWorks: String(whyItWorks || ""),
          referenceBreakdown: cleanRef ? String(referenceBreakdown || "").trim() : undefined,
          checkedAt,
          sources: activeSources,
        },
      },
    });
  } catch (error) {
    logServerError("generate-post error", error);
    const { status, message } = parseGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/remix-caption", async (req, res) => {
  try {
    const {
      caption = "",
      style = "Witty & Relatable",
      language = "Hinglish",
      niche = "Lifestyle & Cafe",
    } = req.body ?? {};

    const cleanCaption = String(caption).trim().slice(0, 1200);
    if (!cleanCaption) {
      res.status(400).json({ error: "Please provide a caption to remix." });
      return;
    }

    const languageRule =
      language === "Hinglish"
        ? "Write in natural breezy Gen-Z Indian Hinglish (Roman script)."
        : language === "Hindi"
          ? "Write in modern, aesthetic Hindi (Devanagari script)."
          : "Write in crisp, effortless modern English.";

    const interaction = await createWithProviderFallback({
        model: MODEL_TEXT,
        system_instruction: `You rewrite Instagram captions for a 23-year-old Indian woman creator. ${languageRule} Keep hashtags out of the caption body. Max 1-2 subtle emojis.`,
        input: `Remix this Instagram caption into a "${String(style).slice(0, 60)}" vibe for the "${String(niche).slice(0, 60)}" niche:\n\n${cleanCaption}`,
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              hookLine: { type: "string" },
              caption: { type: "string" },
              firstComment: { type: "string" },
            },
            required: ["hookLine", "caption", "firstComment"],
          },
        },
      });

    const parsed = safeJsonParse<{ hookLine: string; caption: string; firstComment: string }>(
      interaction.output_text,
      "Could not remix caption right now.",
    );
    res.json({ ...parsed, aiProvider: interaction.provider, fallbackNotice: interaction.fallbackNotice });
  } catch (error) {
    logServerError("remix-caption error", error);
    const { status, message } = parseGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/generate-week", async (req, res) => {
  try {
    const {
      primaryNiche = "Mixed Lifestyle & Fashion",
      language = "Hinglish",
      goal = "Grow followers & saves",
      dayDates = [],
    } = req.body ?? {};

    const cleanDates = Array.isArray(dayDates)
      ? dayDates.slice(0, 7).map((d) => ({
          dayName: String(d?.dayName || "").slice(0, 20),
          dateLabel: String(d?.dateLabel || "").slice(0, 24),
        }))
      : [];

    const languageRule =
      language === "Hinglish"
        ? "Use natural Hinglish (Roman script) for title, hookLine, and brief."
        : language === "Hindi"
          ? "Use natural modern Hindi (Devanagari script) for title, hookLine, and brief."
          : "Use crisp modern English for title, hookLine, and brief.";

    const scheduleHint =
      cleanDates.length === 7
        ? cleanDates.map((d, i) => `Day ${i + 1}: ${d.dayName} (${d.dateLabel})`).join(", ")
        : "Monday through Sunday (7 days)";

    // Check live Instagram trends first before planning the week
    const trendData = await runTrendResearch({
      niche: String(primaryNiche).slice(0, 80),
      format: "Mixed Reels, Photo Posts, and Carousels",
      language: String(language).slice(0, 30),
      customTopic: String(goal).slice(0, 80),
      dayLabel: "Next 7 Days",
    });

    const interaction = await createWithProviderFallback({
        model: MODEL_TEXT,
        system_instruction: `You are an Instagram content strategist building a balanced, high-engagement 7-day plan for a 23-year-old Indian woman creator. Base the week's ideas on the live trending insights provided below. Mix Reels, Photo Posts, and Carousels so her feed feels cohesive and realistic to shoot in one week. ${languageRule}`,
        input: `Create a 7-day Instagram plan.
Schedule: ${scheduleHint}
Primary Vibe: ${String(primaryNiche).slice(0, 80)}
Goal: ${String(goal).slice(0, 80)}

LIVE TRENDING IDEAS & VIEW INSIGHTS TO APPLY:
${trendData.brief}

For each day, choose photoKey from: "cafe", "street", "ethnic", "morning", "sunset", "travel".`,
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "array",
            items: {
              type: "object",
              properties: {
                dayName: { type: "string" },
                title: { type: "string" },
                niche: { type: "string" },
                format: { type: "string", enum: ["Photo Post", "Reel", "Carousel", "Story Series"] },
                hookLine: { type: "string" },
                brief: { type: "string" },
                bestTime: { type: "string" },
                photoKey: { type: "string", enum: [...VALID_PHOTO_KEYS] },
                hashtags: { type: "array", items: { type: "string" } },
              },
              required: ["dayName", "title", "niche", "format", "hookLine", "brief", "bestTime", "photoKey", "hashtags"],
            },
          },
        },
      });

    const days = safeJsonParse<Array<Record<string, unknown>>>(
      interaction.output_text,
      "Unable to parse the 7-day plan. Please try again.",
    );

    res.json({
      aiProvider: interaction.provider,
      fallbackNotice:
        Array.from(new Set([trendData.fallbackNotice, interaction.fallbackNotice].filter(Boolean))).join(" ") || undefined,
      trendSummary: trendData.brief,
      trendNews: trendData.news,
      checkedAt: trendData.checkedAt,
      sources: trendData.sources,
      days: days.slice(0, 7).map((item, idx) => ({
        ...item,
        dayName: cleanDates[idx]?.dayName || String(item.dayName || `Day ${idx + 1}`),
        dateLabel: cleanDates[idx]?.dateLabel || `Day ${idx + 1}`,
        photoKey: VALID_PHOTO_KEYS.includes(item.photoKey as (typeof VALID_PHOTO_KEYS)[number])
          ? item.photoKey
          : VALID_PHOTO_KEYS[idx % VALID_PHOTO_KEYS.length],
      })),
    });
  } catch (error) {
    logServerError("generate-week error", error);
    const { status, message } = parseGeminiError(error);
    res.status(status).json({ error: message });
  }
});

/* ----------------------------- Instagram auto-publish ----------------------------- */
// Uses the Instagram API with Instagram Login (Business Login for Instagram).
// The access token stays in the user's browser (localStorage); the server only
// exchanges the login code and proxies publish calls to graph.instagram.com.
const IG_GRAPH_VERSION = (process.env.INSTAGRAM_API_VERSION || "v27.0").trim();
const IG_GRAPH_BASE = `https://graph.instagram.com/${IG_GRAPH_VERSION}`;
const IG_SCOPES = "instagram_business_basic,instagram_business_content_publish";
const igOauthStates = new Map<string, { expiresAt: number; appId: string; appSecret: string }>();
const IG_TEMP_DIR = path.join(os.tmpdir(), "roshni-ig-media");
const IG_EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
};
const IG_MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  mp4: "video/mp4",
  mov: "video/quicktime",
};

function isInstagramConfigured(): boolean {
  return Boolean(process.env.INSTAGRAM_APP_ID && process.env.INSTAGRAM_APP_SECRET);
}

function requestBaseUrl(req: express.Request): string {
  const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "https")
    .split(",")[0]
    .trim();
  return `${proto}://${req.get("host")}`;
}

function instagramRedirectUri(req: express.Request): string {
  const explicit = (process.env.INSTAGRAM_REDIRECT_URI || "").trim();
  if (explicit) return explicit;
  return `${requestBaseUrl(req)}/api/instagram/oauth/callback`;
}

function frontendBaseUrl(req: express.Request): string {
  const explicit = (process.env.APP_URL || "").trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  return requestBaseUrl(req);
}

app.get("/api/instagram/status", (_req, res) => {
  res.json({ configured: isInstagramConfigured() });
});

app.post("/api/instagram/oauth/start", (req, res) => {
  const envAppId = String(process.env.INSTAGRAM_APP_ID || "").trim();
  const envAppSecret = String(process.env.INSTAGRAM_APP_SECRET || "").trim();
  const bodyAppId = String(req.body?.appId || "").trim();
  const bodyAppSecret = String(req.body?.appSecret || "").trim();
  const appId = bodyAppId || envAppId;
  const appSecret = bodyAppSecret || envAppSecret;
  if (!appId || !appSecret) {
    res.status(400).json({
      error:
        "Add your Instagram App ID and App Secret in Instagram Desk > API Settings, or set INSTAGRAM_APP_ID and INSTAGRAM_APP_SECRET on the server.",
    });
    return;
  }
  const now = Date.now();
  for (const [key, entry] of igOauthStates) {
    if (entry.expiresAt < now) igOauthStates.delete(key);
  }
  const state = crypto.randomBytes(16).toString("hex");
  igOauthStates.set(state, { expiresAt: now + 10 * 60 * 1000, appId, appSecret });
  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: instagramRedirectUri(req),
    response_type: "code",
    scope: IG_SCOPES,
    state,
  });
  res.json({ url: `https://www.instagram.com/oauth/authorize?${params.toString()}` });
});

app.get("/api/instagram/oauth/callback", async (req, res) => {
  const base = frontendBaseUrl(req);
  const fail = (message: string) => {
    const frag = new URLSearchParams({ instagram: "error", message: message.slice(0, 240) });
    res.redirect(`${base}/#${frag.toString()}`);
  };
  try {
    const { code, state, error, error_description: errorDescription } = req.query;
    if (error) {
      fail(String(errorDescription || error));
      return;
    }
    if (typeof code !== "string" || !code) {
      fail("Instagram did not return an authorization code.");
      return;
    }
    const stateEntry = typeof state === "string" ? igOauthStates.get(state) : undefined;
    if (!stateEntry || stateEntry.expiresAt < Date.now()) {
      fail("Instagram login link expired. Please try connecting again.");
      return;
    }
    igOauthStates.delete(String(state));

    const cleanCode = code.replace(/#_$/, "");
    const redirectUri = instagramRedirectUri(req);
    const clientId = stateEntry.appId || String(process.env.INSTAGRAM_APP_ID || "");
    const clientSecret = stateEntry.appSecret || String(process.env.INSTAGRAM_APP_SECRET || "");
    if (!clientId || !clientSecret) {
      fail("Instagram App ID or App Secret is missing. Add them again in Instagram Desk > API Settings.");
      return;
    }

    // 1. Exchange code for a short-lived token (valid 1 hour).
    const shortRes = await fetch("https://api.instagram.com/oauth/access_token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
        code: cleanCode,
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const shortData = await shortRes.json().catch(() => ({} as any));
    if (!shortRes.ok || !shortData?.access_token) {
      throw new Error(shortData?.error_message || shortData?.error?.message || "Could not get an Instagram access token.");
    }

    // 2. Exchange it for a long-lived token (valid 60 days).
    let token = String(shortData.access_token);
    let expiresInSec = 3600;
    try {
      const longParams = new URLSearchParams({
        grant_type: "ig_exchange_token",
        client_secret: clientSecret,
        access_token: token,
      });
      const longRes = await fetch(`https://graph.instagram.com/access_token?${longParams.toString()}`, {
        signal: AbortSignal.timeout(20_000),
      });
      const longData = await longRes.json().catch(() => ({} as any));
      if (longRes.ok && longData?.access_token) {
        token = String(longData.access_token);
        expiresInSec = Number(longData.expires_in || 5184000);
      }
    } catch {
      // Keep the short-lived token if the long-lived exchange fails.
    }

    // 3. Read the Instagram username and user id.
    let username = "";
    let userId = String(shortData?.user_id || "");
    try {
      const meRes = await fetch(`${IG_GRAPH_BASE}/me?fields=user_id,username`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(20_000),
      });
      const me = await meRes.json().catch(() => ({} as any));
      if (meRes.ok) {
        username = String(me?.username || "");
        userId = String(me?.user_id || me?.id || userId);
      }
    } catch {
      // Username is optional; publishing can still resolve the id from the token.
    }

    const frag = new URLSearchParams({
      instagram: "connected",
      ig_token: token,
      ig_user_id: userId,
      ig_username: username,
      ig_expires: String(Date.now() + expiresInSec * 1000),
    });
    res.redirect(`${base}/#${frag.toString()}`);
  } catch (err) {
    logServerError("instagram oauth error", err);
    fail(err instanceof Error ? err.message : "Instagram connect failed. Please try again.");
  }
});

// Temporary public hosting for the media file that Instagram fetches while publishing.
app.post(
  "/api/instagram/upload",
  express.raw({ type: Object.keys(IG_EXT_BY_MIME), limit: "310mb" }),
  (req, res) => {
    try {
      const contentType = String(req.headers["content-type"] || "")
        .split(";")[0]
        .trim()
        .toLowerCase();
      const ext = IG_EXT_BY_MIME[contentType];
      if (!ext) {
        res.status(400).json({ error: "Unsupported file type. Use JPEG/PNG for photos or MP4/MOV for Reels." });
        return;
      }
      const buf = req.body as Buffer;
      if (!Buffer.isBuffer(buf) || buf.length === 0) {
        res.status(400).json({ error: "No file received." });
        return;
      }
      if (buf.length > 310 * 1024 * 1024) {
        res.status(400).json({ error: "File is too large. Instagram allows up to 300 MB for Reels and 8 MB for photos." });
        return;
      }
      fs.mkdirSync(IG_TEMP_DIR, { recursive: true });
      for (const f of fs.readdirSync(IG_TEMP_DIR)) {
        const fp = path.join(IG_TEMP_DIR, f);
        try {
          // Keep media files that a pending scheduled post still needs.
          if (isMediaReferencedBySchedule(f)) continue;
          if (Date.now() - fs.statSync(fp).mtimeMs > 7 * 24 * 60 * 60 * 1000) fs.unlinkSync(fp);
        } catch {
          // Ignore cleanup errors.
        }
      }
      const name = `${crypto.randomUUID()}.${ext}`;
      fs.writeFileSync(path.join(IG_TEMP_DIR, name), buf);
      res.json({ url: `${requestBaseUrl(req)}/api/instagram/media/${name}` });
    } catch (err) {
      logServerError("instagram upload error", err);
      res.status(500).json({ error: "Could not store the file. Please try again." });
    }
  },
);

app.get("/api/instagram/media/:file", (req, res) => {
  const file = String(req.params.file || "");
  const match = /^[a-f0-9-]+\.(jpg|png|mp4|mov)$/i.exec(file);
  if (!match) {
    res.status(400).json({ error: "Invalid media id." });
    return;
  }
  const fp = path.join(IG_TEMP_DIR, file);
  if (!fs.existsSync(fp)) {
    res.status(404).json({ error: "Media not found or expired." });
    return;
  }
  res.setHeader("Content-Type", IG_MIME_BY_EXT[match[1].toLowerCase()]);
  res.setHeader("Cache-Control", "no-store");
  fs.createReadStream(fp).pipe(res);
});

type InstagramPublishInput = {
  token: string;
  igUserId: string;
  kind: "photo" | "reel";
  mediaUrl: string;
  caption: string;
  altText: string;
  shareToFeed: boolean;
};

/** Creates the container, waits for processing and publishes it to Instagram. */
async function publishInstagramMedia(input: InstagramPublishInput): Promise<{ id: string; permalink: string }> {
  const { token, kind, mediaUrl: cleanMedia, caption: cleanCaption, altText: cleanAlt, shareToFeed } = input;
  const isReel = kind === "reel";
  const authHeaders = { Authorization: `Bearer ${token}` };

  let igUserId = String(input.igUserId || "").trim();
  if (!igUserId) {
    const meRes = await fetch(`${IG_GRAPH_BASE}/me?fields=user_id,username`, {
      headers: authHeaders,
      signal: AbortSignal.timeout(20_000),
    });
    const me = await meRes.json().catch(() => ({} as any));
    if (!meRes.ok || !(me?.user_id || me?.id)) {
      throw new Error(me?.error?.message || "Could not read the Instagram account for this token.");
    }
    igUserId = String(me.user_id || me.id);
  }

  // 1. Create the media container.
  const containerParams = new URLSearchParams();
  if (isReel) {
    containerParams.set("media_type", "REELS");
    containerParams.set("video_url", cleanMedia);
    containerParams.set("share_to_feed", String(Boolean(shareToFeed)));
    if (cleanCaption) containerParams.set("caption", cleanCaption);
  } else {
    containerParams.set("image_url", cleanMedia);
    if (cleanCaption) containerParams.set("caption", cleanCaption);
    if (cleanAlt) containerParams.set("alt_text", cleanAlt);
  }
  const createRes = await fetch(`${IG_GRAPH_BASE}/${igUserId}/media`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/x-www-form-urlencoded" },
    body: containerParams,
    signal: AbortSignal.timeout(60_000),
  });
  const created = await createRes.json().catch(() => ({} as any));
  const containerId = created?.id;
  if (!createRes.ok || !containerId) {
    throw new Error(created?.error?.message || "Instagram refused to create the media container.");
  }

  // 2. Wait until Instagram finishes processing the container.
  let statusCode = "";
  let statusMessage = "";
  const deadline = Date.now() + (isReel ? 110_000 : 30_000);
  while (Date.now() < deadline) {
    const stRes = await fetch(`${IG_GRAPH_BASE}/${containerId}?fields=status_code,status`, {
      headers: authHeaders,
      signal: AbortSignal.timeout(15_000),
    });
    const st = await stRes.json().catch(() => ({} as any));
    statusCode = String(st?.status_code || "");
    statusMessage = String(st?.status || "");
    if (statusCode === "FINISHED") break;
    if (statusCode === "ERROR" || statusCode === "EXPIRED") {
      throw new Error(statusMessage || `Instagram could not process the ${isReel ? "video" : "photo"}.`);
    }
    if (!stRes.ok) {
      throw new Error(st?.error?.message || "Could not check the Instagram upload status.");
    }
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  if (statusCode !== "FINISHED") {
    throw new Error("Instagram is still processing the upload. Wait a minute and try again.");
  }

  // 3. Publish the container.
  const pubRes = await fetch(`${IG_GRAPH_BASE}/${igUserId}/media_publish`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ creation_id: String(containerId) }),
    signal: AbortSignal.timeout(60_000),
  });
  const pub = await pubRes.json().catch(() => ({} as any));
  const mediaId = pub?.id;
  if (!pubRes.ok || !mediaId) {
    throw new Error(pub?.error?.message || "Instagram could not publish the post.");
  }

  // 4. Read the public post link (best effort).
  let permalink = "";
  try {
    const plRes = await fetch(`${IG_GRAPH_BASE}/${mediaId}?fields=permalink`, {
      headers: authHeaders,
      signal: AbortSignal.timeout(10_000),
    });
    const pl = await plRes.json().catch(() => ({} as any));
    if (plRes.ok && typeof pl?.permalink === "string") permalink = pl.permalink;
  } catch {
    // Permalink is optional.
  }

  return { id: String(mediaId), permalink };
}

app.post("/api/instagram/publish", async (req, res) => {
  try {
    const {
      token: rawToken,
      igUserId: rawUserId,
      kind = "photo",
      mediaUrl,
      caption = "",
      altText = "",
      shareToFeed = true,
    } = req.body ?? {};
    const token = String(rawToken || "").trim();
    if (!token) {
      res.status(401).json({ error: "Connect your Instagram account first." });
      return;
    }
    const cleanMedia = String(mediaUrl || "").trim();
    if (!isSafeHttpUrl(cleanMedia) || !cleanMedia.startsWith("https://")) {
      res.status(400).json({ error: "A public HTTPS media URL is required. Upload the file first." });
      return;
    }
    const result = await publishInstagramMedia({
      token,
      igUserId: String(rawUserId || "").trim(),
      kind: kind === "reel" ? "reel" : "photo",
      mediaUrl: cleanMedia,
      caption: String(caption || "").slice(0, 2200),
      altText: String(altText || "").replace(/[<>]/g, "").trim().slice(0, 1000),
      shareToFeed: Boolean(shareToFeed),
    });
    res.json(result);
  } catch (error) {
    logServerError("instagram publish error", error);
    const message = error instanceof Error ? error.message : "Instagram publish failed.";
    res.status(502).json({ error: message.slice(0, 300) });
  }
});

/* --------------------------- Instagram schedule queue --------------------------- */
// Scheduled posts are stored on the server (data/instagram-schedules.json) so they
// can publish even when the app is closed. A 30-second loop publishes due posts.
const IG_SCHEDULE_FILE = path.join(process.cwd(), "data", "instagram-schedules.json");
const IG_SCHEDULE_MAX_DAYS = 35;
const IG_SCHEDULE_MAX_PENDING = 30;
const IG_SCHEDULE_TICK_MS = 30_000;

type InstagramScheduleJob = {
  id: string;
  createdAt: string;
  publishAt: string;
  kind: "photo" | "reel";
  mediaUrl: string;
  caption: string;
  altText: string;
  shareToFeed: boolean;
  token: string;
  igUserId: string;
  status: "scheduled" | "publishing" | "published" | "failed";
  result?: { id: string; permalink: string };
  error?: string;
  publishedAt?: string;
};

let igScheduleJobs: InstagramScheduleJob[] = [];
let igScheduleLoaded = false;
let igScheduleBusy = false;

function loadInstagramSchedules(): InstagramScheduleJob[] {
  if (igScheduleLoaded) return igScheduleJobs;
  igScheduleLoaded = true;
  try {
    if (fs.existsSync(IG_SCHEDULE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(IG_SCHEDULE_FILE, "utf-8"));
      if (Array.isArray(parsed)) {
        igScheduleJobs = parsed.filter(
          (j) => j && typeof j.id === "string" && typeof j.publishAt === "string" && typeof j.status === "string",
        );
      }
    }
  } catch (err) {
    console.warn("[Instagram scheduler] could not read saved schedules:", err instanceof Error ? err.message : err);
    igScheduleJobs = [];
  }
  return igScheduleJobs;
}

function saveInstagramSchedules(): void {
  try {
    fs.mkdirSync(path.dirname(IG_SCHEDULE_FILE), { recursive: true });
    const tmp = `${IG_SCHEDULE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(igScheduleJobs, null, 2));
    fs.renameSync(tmp, IG_SCHEDULE_FILE);
  } catch (err) {
    console.warn("[Instagram scheduler] could not save schedules:", err instanceof Error ? err.message : err);
  }
}

function publicSchedule(job: InstagramScheduleJob) {
  const { token: _token, ...rest } = job;
  return rest;
}

// Upload cleanup must keep media files that a pending schedule still needs.
function isMediaReferencedBySchedule(fileName: string): boolean {
  return loadInstagramSchedules().some(
    (j) =>
      (j.status === "scheduled" || j.status === "publishing") &&
      typeof j.mediaUrl === "string" &&
      j.mediaUrl.includes(`/api/instagram/media/${fileName}`),
  );
}

async function runDueInstagramSchedules(): Promise<void> {
  if (igScheduleBusy) return;
  igScheduleBusy = true;
  try {
    const jobs = loadInstagramSchedules();
    const now = Date.now();
    const due = jobs
      .filter((j) => j.status === "scheduled" && Date.parse(j.publishAt) <= now)
      .sort((a, b) => Date.parse(a.publishAt) - Date.parse(b.publishAt));
    for (const job of due) {
      job.status = "publishing";
      saveInstagramSchedules();
      try {
        const result = await publishInstagramMedia({
          token: job.token,
          igUserId: job.igUserId,
          kind: job.kind,
          mediaUrl: job.mediaUrl,
          caption: job.caption,
          altText: job.altText,
          shareToFeed: job.shareToFeed,
        });
        job.status = "published";
        job.result = result;
        job.publishedAt = new Date().toISOString();
        job.error = undefined;
        console.log(`[Instagram scheduler] published scheduled post ${job.id}`);
      } catch (err) {
        job.status = "failed";
        job.error = (err instanceof Error ? err.message : "Instagram publish failed.").slice(0, 300);
        console.warn(`[Instagram scheduler] scheduled post ${job.id} failed: ${job.error}`);
      }
      saveInstagramSchedules();
    }
    // Keep finished jobs for 30 days, then prune them.
    const cutoff = now - 30 * 24 * 60 * 60 * 1000;
    const before = jobs.length;
    igScheduleJobs = jobs.filter(
      (j) => !((j.status === "published" || j.status === "failed") && Date.parse(j.publishedAt || j.publishAt) < cutoff),
    );
    if (igScheduleJobs.length !== before) saveInstagramSchedules();
  } finally {
    igScheduleBusy = false;
  }
}

function startInstagramScheduler(): void {
  loadInstagramSchedules();
  // Publish anything that became due while the server was down, then check every 30 seconds.
  void runDueInstagramSchedules();
  setInterval(() => {
    void runDueInstagramSchedules();
  }, IG_SCHEDULE_TICK_MS);
}

function scheduleTokenFromRequest(req: express.Request): string {
  const header = String(req.headers.authorization || "").trim();
  if (header.toLowerCase().startsWith("bearer ")) return header.slice(7).trim();
  return "";
}

app.post("/api/instagram/schedule", (req, res) => {
  try {
    const {
      token: rawToken,
      igUserId = "",
      kind = "photo",
      mediaUrl,
      caption = "",
      altText = "",
      shareToFeed = true,
      publishAt,
    } = req.body ?? {};
    const token = String(rawToken || "").trim();
    if (!token) {
      res.status(401).json({ error: "Connect your Instagram account first." });
      return;
    }
    const cleanMedia = String(mediaUrl || "").trim();
    if (!isSafeHttpUrl(cleanMedia) || !cleanMedia.startsWith("https://")) {
      res.status(400).json({ error: "A public HTTPS media URL is required. Upload the file first." });
      return;
    }
    const cleanCaption = String(caption || "").trim().slice(0, 2200);
    if (!cleanCaption) {
      res.status(400).json({ error: "Caption likho." });
      return;
    }
    const when = Date.parse(String(publishAt || ""));
    if (!when || Number.isNaN(when)) {
      res.status(400).json({ error: "Publish time sahi nahi hai." });
      return;
    }
    const now = Date.now();
    if (when < now - 60_000) {
      res.status(400).json({ error: "Publish time guzar chuka hai. Future time choose karo." });
      return;
    }
    if (when > now + IG_SCHEDULE_MAX_DAYS * 24 * 60 * 60 * 1000) {
      res.status(400).json({ error: `Schedule sirf ${IG_SCHEDULE_MAX_DAYS} din aage tak kar sakte ho.` });
      return;
    }
    loadInstagramSchedules();
    const pendingCount = igScheduleJobs.filter((j) => j.status === "scheduled" || j.status === "publishing").length;
    if (pendingCount >= IG_SCHEDULE_MAX_PENDING) {
      res.status(400).json({ error: "Schedule queue full hai. Kuch scheduled posts delete karo." });
      return;
    }
    const job: InstagramScheduleJob = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      publishAt: new Date(when).toISOString(),
      kind: kind === "reel" ? "reel" : "photo",
      mediaUrl: cleanMedia,
      caption: cleanCaption,
      altText: String(altText || "").replace(/[<>]/g, "").trim().slice(0, 1000),
      shareToFeed: Boolean(shareToFeed),
      token,
      igUserId: String(igUserId || "").trim(),
      status: "scheduled",
    };
    igScheduleJobs.push(job);
    saveInstagramSchedules();
    res.json({ job: publicSchedule(job) });
  } catch (error) {
    logServerError("instagram schedule error", error);
    const message = error instanceof Error ? error.message : "Could not schedule this post.";
    res.status(500).json({ error: message.slice(0, 300) });
  }
});

app.get("/api/instagram/schedules", (req, res) => {
  const token = scheduleTokenFromRequest(req);
  if (!token) {
    res.status(401).json({ error: "Connect your Instagram account first." });
    return;
  }
  loadInstagramSchedules();
  const jobs = igScheduleJobs
    .filter((j) => j.token === token)
    .sort((a, b) => Date.parse(a.publishAt) - Date.parse(b.publishAt))
    .map(publicSchedule);
  res.json({ jobs });
});

app.delete("/api/instagram/schedules/:id", (req, res) => {
  const token = scheduleTokenFromRequest(req);
  if (!token) {
    res.status(401).json({ error: "Connect your Instagram account first." });
    return;
  }
  loadInstagramSchedules();
  const job = igScheduleJobs.find((j) => j.id === req.params.id && j.token === token);
  if (!job) {
    res.status(404).json({ error: "Scheduled post nahi mila." });
    return;
  }
  if (job.status === "publishing") {
    res.status(409).json({ error: "Ye post abhi publish ho raha hai, delete nahi ho sakta." });
    return;
  }
  igScheduleJobs = igScheduleJobs.filter((j) => j.id !== job.id);
  saveInstagramSchedules();
  res.json({ ok: true });
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  const distPath = path.resolve(__dirname, "dist");

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  startInstagramScheduler();

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Roshni Studio server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
