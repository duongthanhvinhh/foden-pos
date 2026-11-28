"use client";

import { getSupabaseBrowserClient } from "./browser";

export type UploadBucket = "avatars" | "blog-images" | "documents" | "private";

const limits: Record<UploadBucket, { bytes: number; types: RegExp }> = {
  avatars: { bytes: 2 * 1024 * 1024, types: /^image\/(png|jpeg|webp|gif)$/ },
  "blog-images": { bytes: 5 * 1024 * 1024, types: /^image\/(png|jpeg|webp|gif)$/ },
  documents: { bytes: 5 * 1024 * 1024, types: /^application\/pdf$/ },
  private: { bytes: 10 * 1024 * 1024, types: /.*/ },
};

/** Why an upload failed; the UI turns it into a message in the visitor's language. */
export class UploadError extends Error {
  constructor(
    readonly reason: "type" | "size" | "failed",
    readonly maxMb?: number,
    detail?: string,
  ) {
    super(detail ?? `Upload failed: ${reason}`);
    this.name = "UploadError";
  }
}

/** Localised message for any upload failure (`t` is the "upload" namespace). */
export function uploadErrorMessage(error: unknown, t: (key: "type" | "size" | "failed", values?: { mb: number }) => string): string {
  if (error instanceof UploadError) return error.reason === "size" ? t("size", { mb: error.maxMb ?? 0 }) : t(error.reason);
  return t("failed");
}

/**
 * Direct browser → Storage upload into `{userId}/{folder}/…` (RLS enforces the prefix).
 * Validated client-side for UX; bucket limits are the authoritative check.
 */
export async function uploadToStorage(bucket: UploadBucket, userId: string, file: File, folder = "") {
  const limit = limits[bucket];
  if (!limit.types.test(file.type)) throw new UploadError("type");
  if (file.size > limit.bytes) throw new UploadError("size", Math.round(limit.bytes / 1024 / 1024));
  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  const safeName = file.name.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);
  const path = [userId, folder, `${Date.now()}-${safeName}.${ext}`].filter(Boolean).join("/");
  const storage = getSupabaseBrowserClient().storage.from(bucket);
  const { error } = await storage.upload(path, file, { upsert: false, contentType: file.type, cacheControl: "31536000" });
  if (error) throw new UploadError("failed", undefined, error.message);
  return { path, url: storage.getPublicUrl(path).data.publicUrl };
}
