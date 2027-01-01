import type { ReferenceImagePayload } from "../types";

/**
 * Resizes an uploaded image file to a fast, crisp JPEG payload (max 1024px edge)
 * so reference image analysis stays fast and lightweight.
 */
export async function prepareReferenceImage(file: File): Promise<ReferenceImagePayload> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file (JPG, PNG, or WebP).");
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read image file."));
    };
    reader.onerror = () => reject(new Error("Failed to read the selected image."));
    reader.readAsDataURL(file);
  });

  return resizeDataUrlToPayload(rawDataUrl, file.name);
}

export async function resizeDataUrlToPayload(
  rawDataUrl: string,
  name = "reference-image.jpg",
  maxEdge = 1024,
): Promise<ReferenceImagePayload> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not decode the reference image."));
    el.src = rawDataUrl;
  });

  let { naturalWidth: width, naturalHeight: height } = img;
  if (width > maxEdge || height > maxEdge) {
    if (width >= height) {
      height = Math.round((height / width) * maxEdge);
      width = maxEdge;
    } else {
      width = Math.round((width / height) * maxEdge);
      height = maxEdge;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas is unavailable in this browser.");
  }
  ctx.drawImage(img, 0, 0, width, height);

  const jpegUrl = canvas.toDataURL("image/jpeg", 0.82);
  const commaIdx = jpegUrl.indexOf(",");
  const base64 = commaIdx >= 0 ? jpegUrl.slice(commaIdx + 1) : jpegUrl;

  return {
    dataUrl: jpegUrl,
    base64,
    mimeType: "image/jpeg",
    name,
  };
}
