"use client";

export interface PixelArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read the image"));
    img.src = src;
  });
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function encode(canvas: HTMLCanvasElement, baseName: string): Promise<File> {
  let blob = await toBlob(canvas, "image/webp", 0.9);
  // Browsers without a WebP encoder silently fall back to PNG; prefer the smaller JPEG then.
  if (!blob || blob.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg", 0.9);
  if (!blob) throw new Error("Could not create the image");
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  return new File([blob], `${baseName}.${ext}`, { type: blob.type });
}

/** The image rotated by `rotation` degrees, on a canvas sized to the rotated bounding box. */
function rotatedCanvas(img: HTMLImageElement, rotation: number, scale = 1): HTMLCanvasElement {
  const rad = (rotation * Math.PI) / 180;
  const w = img.width * scale;
  const h = img.height * scale;
  const boxW = Math.abs(Math.cos(rad) * w) + Math.abs(Math.sin(rad) * h);
  const boxH = Math.abs(Math.sin(rad) * w) + Math.abs(Math.cos(rad) * h);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(boxW);
  canvas.height = Math.round(boxH);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported");
  ctx.imageSmoothingQuality = "high";
  ctx.translate(boxW / 2, boxH / 2);
  ctx.rotate(rad);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  return canvas;
}

/**
 * The whole photo (no crop), rotated like the crop, with its longest side capped at `maxSide`.
 * A small, unrotated JPEG/PNG/WebP is returned untouched so the original quality is kept.
 */
export async function prepareOriginal(file: File, src: string, rotation = 0, maxSide = 2048, maxBytes = 1.9 * 1024 * 1024): Promise<File> {
  const img = await loadImage(src);
  const fits = Math.max(img.width, img.height) <= maxSide && file.size <= maxBytes;
  if (fits && rotation % 360 === 0 && /^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  return encode(rotatedCanvas(img, rotation, scale), "avatar-original");
}

/**
 * Renders `area` (in pixels of the image rotated by `rotation` degrees, as reported by
 * react-easy-crop) into a square `size`×`size` image. WebP where the browser can encode it,
 * JPEG otherwise.
 */
export async function cropImage(src: string, area: PixelArea, size = 512, rotation = 0): Promise<File> {
  const img = await loadImage(src);
  // react-easy-crop measures `area` inside the rotated image's bounding box.
  const rotated = rotatedCanvas(img, rotation);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported");
  ctx.imageSmoothingQuality = "high";
  // Transparent PNG areas would turn black in JPEG; paint white first.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(rotated, area.x, area.y, area.width, area.height, 0, 0, size, size);
  return encode(canvas, "avatar");
}
