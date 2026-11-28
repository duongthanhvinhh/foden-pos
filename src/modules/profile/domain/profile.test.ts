import { describe, expect, it } from "vitest";
import { profileSchema } from "./profile";

const row = {
  id: "8f1d2c3b-4a5e-4f60-8a7b-9c0d1e2f3a4b",
  fullName: "Owner",
  headline: "Software Engineer",
  tagline: "",
  bio: "",
  careerSummary: "",
  contentLocale: "en",
  avatarUrl: "https://example.supabase.co/storage/v1/object/public/avatars/u/avatar.webp",
  cvUrl: null,
  email: null,
  phone: null,
  location: null,
  birthDate: null,
  isPublic: true,
  createdAt: "2026-11-28T00:00:00Z",
  updatedAt: "2026-11-28T00:00:00Z",
};

describe("profileSchema avatar", () => {
  it("keeps the cropped avatar and the full original photo apart", () => {
    const original = "https://example.supabase.co/storage/v1/object/public/avatars/u/original/photo.jpg";
    const p = profileSchema.parse({ ...row, avatarOriginalUrl: original });
    expect(p.avatarUrl).toBe(row.avatarUrl);
    expect(p.avatarOriginalUrl).toBe(original);
  });
  it("accepts rows without the original (avatars uploaded before cropping existed)", () => {
    expect(profileSchema.parse(row).avatarOriginalUrl).toBeNull();
  });
});
