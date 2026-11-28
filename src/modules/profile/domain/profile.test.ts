import { describe, expect, it } from "vitest";
import { focusAreaInputSchema, focusAreaSchema, focusView, profileSchema } from "./profile";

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

describe("focus areas", () => {
  const base = { title: "IELTS", description: "", contentLocale: "en", sortOrder: "0", isPublic: "on" };

  it("a target needs a progress value and keeps it", () => {
    expect(focusAreaInputSchema.safeParse({ ...base, kind: "target", progress: "", currentLabel: "6.5", targetLabel: "7.5" }).success).toBe(false);
    const ok = focusAreaInputSchema.parse({ ...base, kind: "target", progress: "55", currentLabel: "6.5", targetLabel: "7.5" });
    expect(ok.progress).toBe(55);
  });

  it("an ongoing area needs a 'now' line and never stores a percentage", () => {
    expect(focusAreaInputSchema.safeParse({ ...base, kind: "ongoing", progress: "60", currentLabel: "", targetLabel: "" }).success).toBe(false);
    const ok = focusAreaInputSchema.parse({ ...base, title: "Career", kind: "ongoing", progress: "60", currentLabel: "Software Engineer", targetLabel: "Tech Lead" });
    expect(ok.progress).toBe(0);
  });

  it("presents a target as a bar and an ongoing area as now -> next", () => {
    expect(focusView({ kind: "target", progress: 55, currentLabel: " 6.5 ", targetLabel: "7.5" })).toEqual({ kind: "target", progress: 55, from: "6.5", to: "7.5" });
    expect(focusView({ kind: "target", progress: 140, currentLabel: "", targetLabel: "" })).toMatchObject({ progress: 100 });
    expect(focusView({ kind: "ongoing", progress: 0, currentLabel: "Software Engineer", targetLabel: "Tech Lead" })).toEqual({ kind: "ongoing", now: "Software Engineer", next: "Tech Lead" });
  });

  it("reads rows saved before migration 0012 as targets", () => {
    const row = { id: "8f1d2c3b-4a5e-4f60-8a7b-9c0d1e2f3a4b", title: "IELTS", description: "", progress: 55, contentLocale: "en", sortOrder: 0, isPublic: true, createdAt: "", updatedAt: "" };
    expect(focusAreaSchema.parse(row)).toMatchObject({ kind: "target", currentLabel: "", targetLabel: "" });
  });
});
