"use client";

import { getSupabaseBrowserClient } from "./browser";

export type UploadBucket = "avatars" | "blog-images" | "documents" | "private";

const limits: Record<UploadBucket, { bytes: number; types: RegExp }> = {
  avatars: { bytes: 2 * 1024 * 1024, types: /^image\/(png|jpeg|webp|gif)$/ },
  "blog-images": { bytes: 5 * 1024 * 1024, types: /^image\/(png|jpeg|webp|gif)$/ },
  documents: { bytes: 5 * 1024 * 1024, types: /^application\/pdf$/ },
  private: { bytes: 10 * 1024 * 1024, types: /.*/ },
};

/**
 * Direct browser → Storage upload into `{userId}/{folder}/…` (RLS enforces the prefix).
 * Validated client-side for UX; bucket limits are the authoritative check.
 */
export async function uploadToStorage(bucket: UploadBucket, userId: string, file: File, folder = "") {
  const limit = limits[bucket];
  if (!limit.types.test(file.type)) throw new Error("Unsupported file type");
  if (file.size > limit.bytes) throw new Error(`File is larger than ${Math.round(limit.bytes / 1024 / 1024)} MB`);
  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  const safeName = file.name.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);
  const path = [userId, folder, `${Date.now()}-${safeName}.${ext}`].filter(Boolean).join("/");
  const storage = getSupabaseBrowserClient().storage.from(bucket);
  const { error } = await storage.upload(path, file, { upsert: false, contentType: file.type, cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return { path, url: storage.getPublicUrl(path).data.publicUrl };
}
