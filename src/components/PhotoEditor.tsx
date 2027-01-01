import { useCallback, useEffect, useRef, useState } from "react";
import { Download, RotateCcw, Upload } from "lucide-react";
import { CARD_PALETTES, FILTER_PRESETS, PHOTO_LIST, STARTER_PHOTOS } from "../data/studioData";
import type { DailyPost, PhotoKey } from "../types";
import { ResilientImage } from "./ResilientImage";

interface PhotoEditorProps {
  post: DailyPost;
  initialText?: string;
  onUploadCustomPhoto: (dataUrl: string) => void;
  onSelectPhotoKey: (key: PhotoKey) => void;
  onUseAsReference: (dataUrl: string, name: string) => void;
  onShowToast: (msg: string) => void;
}

type EditorMode = "photo" | "card";
type AspectChoice = "4:5" | "1:1" | "9:16";
type TextAlignChoice = "left" | "center";
type TextPosChoice = "top" | "center" | "bottom";
type FontStyleChoice = "serif" | "sans";

const DIMENSIONS: Record<AspectChoice, { width: number; height: number; label: string }> = {
  "4:5": { width: 1080, height: 1350, label: "4:5 Feed" },
  "1:1": { width: 1080, height: 1080, label: "1:1 Square" },
  "9:16": { width: 1080, height: 1920, label: "9:16 Story" },
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const paragraphs = text.split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

export function PhotoEditor({
  post,
  initialText,
  onUploadCustomPhoto,
  onSelectPhotoKey,
  onUseAsReference,
  onShowToast,
}: PhotoEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);

  const [mode, setMode] = useState<EditorMode>("photo");
  const [aspect, setAspect] = useState<AspectChoice>("4:5");
  const [overlayText, setOverlayText] = useState(initialText || post.overlayText || post.hookLine);
  const [handle, setHandle] = useState("@yourhandle");
  const [sublabel, setSublabel] = useState(post.niche);
  const [fontStyle, setFontStyle] = useState<FontStyleChoice>("serif");
  const [textAlign, setTextAlign] = useState<TextAlignChoice>("left");
  const [textPos, setTextPos] = useState<TextPosChoice>("bottom");
  const [showOverlay, setShowOverlay] = useState(true);
  const [scrimStrength, setScrimStrength] = useState(65);
  const [fontSize, setFontSize] = useState(74);

  const [activeFilterId, setActiveFilterId] = useState("golden");
  const [brightness, setBrightness] = useState(105);
  const [contrast, setContrast] = useState(106);
  const [saturate, setSaturate] = useState(112);
  const [sepia, setSepia] = useState(14);
  const [warmth, setWarmth] = useState(16);

  const [paletteId, setPaletteId] = useState(CARD_PALETTES[0].id);
  const [imageTick, setImageTick] = useState(0);

  const activePhoto = STARTER_PHOTOS[post.photoKey] || STARTER_PHOTOS.cafe;
  const imageSrc = post.customPhotoUrl || activePhoto.src;
  const activePalette = CARD_PALETTES.find((p) => p.id === paletteId) || CARD_PALETTES[0];

  useEffect(() => {
    if (initialText) {
      setOverlayText(initialText);
    }
  }, [initialText]);

  useEffect(() => {
    setSublabel(post.niche);
  }, [post.niche]);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      loadedImageRef.current = img;
      setImageTick((t) => t + 1);
    };
    img.onerror = () => {
      loadedImageRef.current = null;
      setImageTick((t) => t + 1);
    };
    img.src = imageSrc;
  }, [imageSrc]);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { width, height } = DIMENSIONS[aspect];
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    ctx.clearRect(0, 0, width, height);

    if (mode === "photo") {
      const img = loadedImageRef.current;
      if (img && img.naturalWidth > 0) {
        const imgRatio = img.naturalWidth / img.naturalHeight;
        const canvasRatio = width / height;
        let sx = 0;
        let sy = 0;
        let sw = img.naturalWidth;
        let sh = img.naturalHeight;

        if (imgRatio > canvasRatio) {
          sw = img.naturalHeight * canvasRatio;
          sx = (img.naturalWidth - sw) / 2;
        } else {
          sh = img.naturalWidth / canvasRatio;
          sy = (img.naturalHeight - sh) / 2;
        }

        ctx.save();
        ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) sepia(${sepia}%)`;
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
        ctx.restore();

        if (warmth !== 0) {
          ctx.save();
          if (warmth > 0) {
            ctx.fillStyle = `rgba(255, 178, 92, ${Math.min(0.24, warmth * 0.006)})`;
          } else {
            ctx.fillStyle = `rgba(110, 165, 255, ${Math.min(0.22, Math.abs(warmth) * 0.006)})`;
          }
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }
      } else {
        ctx.fillStyle = "#ececef";
        ctx.fillRect(0, 0, width, height);
      }

      if (showOverlay && scrimStrength > 0) {
        const alpha = Math.min(0.92, scrimStrength / 100);
        if (textPos === "bottom") {
          const grad = ctx.createLinearGradient(0, height * 0.42, 0, height);
          grad.addColorStop(0, "rgba(10, 10, 12, 0)");
          grad.addColorStop(0.6, `rgba(10, 10, 12, ${alpha * 0.55})`);
          grad.addColorStop(1, `rgba(10, 10, 12, ${alpha})`);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);
        } else if (textPos === "top") {
          const grad = ctx.createLinearGradient(0, 0, 0, height * 0.58);
          grad.addColorStop(0, `rgba(10, 10, 12, ${alpha})`);
          grad.addColorStop(0.65, `rgba(10, 10, 12, ${alpha * 0.45})`);
          grad.addColorStop(1, "rgba(10, 10, 12, 0)");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);
        } else {
          ctx.fillStyle = `rgba(10, 10, 12, ${alpha * 0.58})`;
          ctx.fillRect(0, 0, width, height);
        }
      }
    } else {
      // Editorial Typography Card Mode
      ctx.fillStyle = activePalette.bg;
      ctx.fillRect(0, 0, width, height);

      // Subtle editorial hairline frame
      ctx.strokeStyle = activePalette.bgSecondary;
      ctx.lineWidth = 3;
      ctx.strokeRect(56, 56, width - 112, height - 112);

      // Top metadata row
      ctx.fillStyle = activePalette.muted;
      ctx.font = `500 28px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(sublabel || "Daily Note", 104, 108);

      ctx.textAlign = "right";
      ctx.fillText(new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" }), width - 104, 108);

      // Subtle top divider
      ctx.strokeStyle = activePalette.bgSecondary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(104, 166);
      ctx.lineTo(width - 104, 166);
      ctx.stroke();

      // Subtle accent rule near bottom
      ctx.fillStyle = activePalette.accent;
      ctx.fillRect(104, height - 186, 68, 4);

      if (handle.trim()) {
        ctx.fillStyle = activePalette.text;
        ctx.font = `600 30px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        ctx.fillText(handle.trim(), 104, height - 108);
      }
    }

    // Draw primary text overlay / card quote
    if (mode === "card" || showOverlay) {
      const paddingX = mode === "card" ? 104 : 88;
      const maxWidth = width - paddingX * 2;
      const scaledSize = mode === "card" ? fontSize + 10 : fontSize;
      const lineHeight = scaledSize * 1.18;
      const family =
        fontStyle === "serif"
          ? '"Fraunces", Georgia, serif'
          : '"Plus Jakarta Sans", sans-serif';

      ctx.font = `500 ${scaledSize}px ${family}`;
      ctx.textAlign = textAlign;
      ctx.textBaseline = "top";

      const lines = wrapCanvasText(ctx, overlayText.trim() || post.hookLine, maxWidth);
      const totalHeight = lines.length * lineHeight;

      let startY = height - paddingX - totalHeight - 54;
      if (mode === "card" || textPos === "center") {
        startY = (height - totalHeight) / 2;
      } else if (textPos === "top") {
        startY = paddingX + 52;
      }

      const x = textAlign === "center" ? width / 2 : paddingX;

      ctx.fillStyle = mode === "card" ? activePalette.text : "#ffffff";
      lines.forEach((line, idx) => {
        ctx.fillText(line, x, startY + idx * lineHeight);
      });

      if (mode === "photo" && handle.trim()) {
        ctx.font = `500 28px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        const handleY =
          textPos === "top"
            ? Math.min(height - 96, startY + totalHeight + 28)
            : startY + totalHeight + 26;
        ctx.fillText(`${handle.trim()}${sublabel ? `  ·  ${sublabel}` : ""}`, x, handleY);
      }
    }
  }, [
    mode,
    aspect,
    overlayText,
    handle,
    sublabel,
    fontStyle,
    textAlign,
    textPos,
    showOverlay,
    scrimStrength,
    fontSize,
    brightness,
    contrast,
    saturate,
    sepia,
    warmth,
    activePalette,
    post.hookLine,
    imageTick,
  ]);

  useEffect(() => {
    drawCanvas();
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => drawCanvas());
    }
  }, [drawCanvas]);

  const applyPreset = (presetId: string) => {
    const preset = FILTER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActiveFilterId(preset.id);
    setBrightness(preset.brightness);
    setContrast(preset.contrast);
    setSaturate(preset.saturate);
    setSepia(preset.sepia);
    setWarmth(preset.warmth);
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onShowToast("Please upload a valid image file");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onUploadCustomPhoto(reader.result);
        setMode("photo");
        onShowToast("Custom photo loaded into editor");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const url = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = url;
      link.download = `roshni-${mode}-${aspect.replace(":", "x")}-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      onShowToast(`High-res ${DIMENSIONS[aspect].label} PNG downloaded`);
    } catch {
      onShowToast("Could not export image. Please try another photo.");
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl md:text-4xl font-medium tracking-[-0.02em] text-[#141416]">
            Photo &amp; Card Studio
          </h1>
          <p className="text-sm text-[#5c5c66] mt-1.5">
            Upload your own photo or style a curated look, add your viral hook, and download ready-to-post PNGs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onUseAsReference(imageSrc, post.customPhotoUrl ? "editor-photo.jpg" : `${activePhoto.label}.jpg`)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#e4e4e8] bg-white px-4 py-2.5 text-sm font-medium text-[#141416] hover:border-[#c83254] hover:text-[#c83254] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Use as Reference
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-2 rounded-lg bg-[#c83254] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#a82543] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download PNG ({DIMENSIONS[aspect].width}×{DIMENSIONS[aspect].height})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Live Canvas Preview */}
        <div className="lg:col-span-6 flex flex-col items-center space-y-5">
          <div className="w-full flex items-center justify-center rounded-[1.75rem] border border-[#16131a]/8 bg-[#f3f0ee] p-5 md:p-8 shadow-[0_28px_60px_-34px_rgba(22,19,26,0.45)]">
            <canvas
              ref={canvasRef}
              className="w-full h-auto max-h-[600px] object-contain rounded-lg shadow-md"
              style={{
                maxWidth: aspect === "9:16" ? "330px" : aspect === "1:1" ? "460px" : "430px",
              }}
            />
          </div>

          {/* Carousel Quick-Fill Strip */}
          {post.carouselSlides.length > 0 && (
            <div className="w-full space-y-2">
              <span className="text-xs font-medium text-[#5c5c66]">
                Load a line from today&apos;s carousel:
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {post.carouselSlides.map((line, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setOverlayText(line)}
                    className="text-left rounded-lg border border-[#e4e4e8] bg-white px-3 py-2 text-xs text-[#323238] hover:border-[#c83254] transition-colors line-clamp-2 cursor-pointer"
                  >
                    <span className="font-mono text-[#787882] mr-1">0{i + 1}</span>
                    {line}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Studio Controls */}
        <div className="studio-card lg:col-span-6 p-6 space-y-6">
          {/* Mode + Aspect Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#e4e4e8]">
            <div className="inline-flex items-center p-1 rounded-lg bg-[#f2f2f4]">
              <button
                type="button"
                onClick={() => setMode("photo")}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === "photo" ? "bg-white text-[#141416] shadow-xs" : "text-[#5c5c66] hover:text-[#141416]"
                }`}
              >
                Photo Overlay
              </button>
              <button
                type="button"
                onClick={() => setMode("card")}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === "card" ? "bg-white text-[#141416] shadow-xs" : "text-[#5c5c66] hover:text-[#141416]"
                }`}
              >
                Quote Card
              </button>
            </div>

            <div className="inline-flex items-center p-1 rounded-lg bg-[#f2f2f4]">
              {(Object.keys(DIMENSIONS) as AspectChoice[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAspect(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    aspect === key ? "bg-white text-[#141416] shadow-xs" : "text-[#5c5c66] hover:text-[#141416]"
                  }`}
                >
                  {DIMENSIONS[key].label}
                </button>
              ))}
            </div>
          </div>

          {mode === "photo" ? (
            <div className="space-y-5">
              {/* Source Photo Picker + Upload */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#141416]">Choose Photo</span>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#c83254] hover:text-[#a82543] cursor-pointer whitespace-nowrap shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    Upload from Phone / PC
                    <input type="file" accept="image/*" onChange={handleUpload} className="sr-only" />
                  </label>
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {PHOTO_LIST.map((item) => {
                    const selected = !post.customPhotoUrl && post.photoKey === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => onSelectPhotoKey(item.key)}
                        className={`aspect-[3/4] rounded-lg overflow-hidden border-2 transition-transform cursor-pointer ${
                          selected ? "border-[#c83254] scale-[1.02]" : "border-transparent opacity-80 hover:opacity-100"
                        }`}
                        title={item.label}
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

              {/* Filter Presets */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#141416]">Color Look</span>
                  <button
                    type="button"
                    onClick={() => applyPreset("natural")}
                    className="inline-flex items-center gap-1 text-xs text-[#5c5c66] hover:text-[#141416] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {FILTER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id)}
                      className={`px-2 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap truncate cursor-pointer ${
                        activeFilterId === preset.id
                          ? "border-[#141416] bg-[#141416] text-white"
                          : "border-[#e4e4e8] bg-[#fafafa] text-[#323238] hover:border-[#b8b8c2]"
                      }`}
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                <label className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[#5c5c66] tabular-nums">
                    <span>Brightness</span>
                    <span>{brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={75}
                    max={130}
                    value={brightness}
                    onChange={(e) => setBrightness(Number(e.target.value))}
                    className="studio-slider"
                  />
                </label>

                <label className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[#5c5c66] tabular-nums">
                    <span>Contrast</span>
                    <span>{contrast}%</span>
                  </div>
                  <input
                    type="range"
                    min={80}
                    max={140}
                    value={contrast}
                    onChange={(e) => setContrast(Number(e.target.value))}
                    className="studio-slider"
                  />
                </label>

                <label className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[#5c5c66] tabular-nums">
                    <span>Saturation</span>
                    <span>{saturate}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={150}
                    value={saturate}
                    onChange={(e) => setSaturate(Number(e.target.value))}
                    className="studio-slider"
                  />
                </label>

                <label className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[#5c5c66] tabular-nums">
                    <span>Warmth</span>
                    <span>{warmth > 0 ? `+${warmth}` : warmth}</span>
                  </div>
                  <input
                    type="range"
                    min={-25}
                    max={30}
                    value={warmth}
                    onChange={(e) => setWarmth(Number(e.target.value))}
                    className="studio-slider"
                  />
                </label>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <span className="text-xs font-semibold text-[#141416]">Editorial Palette</span>
              <div className="grid grid-cols-5 gap-2.5">
                {CARD_PALETTES.map((palette) => (
                  <button
                    key={palette.id}
                    type="button"
                    onClick={() => setPaletteId(palette.id)}
                    className={`rounded-xl border-2 p-1.5 text-left transition-colors cursor-pointer ${
                      paletteId === palette.id ? "border-[#c83254]" : "border-[#e4e4e8]"
                    }`}
                  >
                    <div
                      className="h-9 w-full rounded-md border border-black/5"
                      style={{ backgroundColor: palette.bg }}
                    />
                    <span className="block text-[11px] font-medium text-[#323238] mt-1.5 truncate">
                      {palette.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Typography & Overlay Controls */}
          <div className="space-y-4 pt-5 border-t border-[#e4e4e8]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#141416]">Text on Design</span>
              {mode === "photo" && (
                <button
                  type="button"
                  onClick={() => setShowOverlay((s) => !s)}
                  className="text-xs font-medium text-[#5c5c66] hover:text-[#141416] cursor-pointer"
                >
                  {showOverlay ? "Hide Overlay" : "Show Overlay"}
                </button>
              )}
            </div>

            <textarea
              value={overlayText}
              onChange={(e) => setOverlayText(e.target.value)}
              rows={2}
              placeholder="Write your hook or quote line..."
              className="w-full rounded-lg border border-[#e4e4e8] bg-[#fafafa] p-3 text-sm text-[#141416] focus:outline-none focus:ring-2 focus:ring-[#c83254]/25 focus:border-[#c83254]"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@yourhandle"
                aria-label="Instagram handle"
                className="h-9 rounded-lg border border-[#e4e4e8] bg-[#fafafa] px-3 text-xs text-[#141416] focus:outline-none focus:border-[#c83254]"
              />
              <input
                type="text"
                value={sublabel}
                onChange={(e) => setSublabel(e.target.value)}
                placeholder="Small note or niche"
                aria-label="Small sublabel"
                className="h-9 rounded-lg border border-[#e4e4e8] bg-[#fafafa] px-3 text-xs text-[#141416] focus:outline-none focus:border-[#c83254]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center p-1 rounded-lg bg-[#f2f2f4]">
                <button
                  type="button"
                  onClick={() => setFontStyle("serif")}
                  className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    fontStyle === "serif" ? "bg-white text-[#141416] shadow-xs" : "text-[#5c5c66]"
                  }`}
                >
                  Editorial Serif
                </button>
                <button
                  type="button"
                  onClick={() => setFontStyle("sans")}
                  className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    fontStyle === "sans" ? "bg-white text-[#141416] shadow-xs" : "text-[#5c5c66]"
                  }`}
                >
                  Clean Sans
                </button>
              </div>

              <div className="inline-flex items-center p-1 rounded-lg bg-[#f2f2f4]">
                {(["left", "center"] as TextAlignChoice[]).map((al) => (
                  <button
                    key={al}
                    type="button"
                    onClick={() => setTextAlign(al)}
                    className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                      textAlign === al ? "bg-white text-[#141416] shadow-xs" : "text-[#5c5c66]"
                    }`}
                  >
                    {al}
                  </button>
                ))}
              </div>

              {mode === "photo" && (
                <div className="inline-flex items-center p-1 rounded-lg bg-[#f2f2f4]">
                  {(["top", "center", "bottom"] as TextPosChoice[]).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setTextPos(pos)}
                      className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                        textPos === pos ? "bg-white text-[#141416] shadow-xs" : "text-[#5c5c66]"
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              <label className="space-y-1.5">
                <div className="flex justify-between text-xs text-[#5c5c66] tabular-nums">
                  <span>Text Size</span>
                  <span>{fontSize}px</span>
                </div>
                <input
                  type="range"
                  min={42}
                  max={108}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="studio-slider"
                />
              </label>

              {mode === "photo" && (
                <label className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[#5c5c66] tabular-nums">
                    <span>Readability Shade</span>
                    <span>{scrimStrength}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={90}
                    value={scrimStrength}
                    onChange={(e) => setScrimStrength(Number(e.target.value))}
                    className="studio-slider"
                  />
                </label>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
