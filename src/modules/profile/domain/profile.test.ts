import { describe, expect, it } from "vitest";
import { focusAreaInputSchema, focusAreaSchema, focusModeValue, focusView, parseFocusMode, profileSchema, type FocusLink } from "./profile";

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
    expect(focusAreaInputSchema.safeParse({ ...base, mode: "target", progress: "", currentLabel: "6.5", targetLabel: "7.5" }).success).toBe(false);
    const ok = focusAreaInputSchema.parse({ ...base, mode: "target", progress: "55", currentLabel: "6.5", targetLabel: "7.5" });
    expect(ok.progress).toBe(55);
  });

  it("an ongoing area needs a 'now' line and never stores a percentage", () => {
    expect(focusAreaInputSchema.safeParse({ ...base, mode: "ongoing", progress: "60", currentLabel: "", targetLabel: "" }).success).toBe(false);
    const ok = focusAreaInputSchema.parse({ ...base, title: "Career", mode: "ongoing", progress: "60", currentLabel: "Software Engineer", targetLabel: "Tech Lead" });
    expect(ok.progress).toBe(0);
  });

  it("presents a target as a bar and an ongoing area as now -> next", () => {
    expect(focusView({ kind: "target", progress: 55, currentLabel: " 6.5 ", targetLabel: "7.5" })).toEqual({ kind: "target", progress: 55, from: "6.5", to: "7.5", synced: "manual", due: null });
    expect(focusView({ kind: "target", progress: 140, currentLabel: "", targetLabel: "" })).toMatchObject({ progress: 100 });
    expect(focusView({ kind: "ongoing", progress: 0, currentLabel: "Software Engineer", targetLabel: "Tech Lead" })).toEqual({ kind: "ongoing", now: "Software Engineer", next: "Tech Lead" });
  });

  it("reads rows saved before migration 0012 as targets", () => {
    const row = { id: "8f1d2c3b-4a5e-4f60-8a7b-9c0d1e2f3a4b", title: "IELTS", description: "", progress: 55, contentLocale: "en", sortOrder: 0, isPublic: true, createdAt: "", updatedAt: "" };
    expect(focusAreaSchema.parse(row)).toMatchObject({ kind: "target", currentLabel: "", targetLabel: "" });
  });
});

describe("synced focus areas", () => {
  const goalId = "44444444-4444-4444-8444-444444444444";
  const trackId = "55555555-5555-4555-8555-555555555555";
  const base = { kind: "target" as const, progress: 10, currentLabel: "typed", targetLabel: "typed goal" };
  const goalLink = (progress: number, status = "active"): FocusLink => ({ focusId: "f", source: "goal", goal: { progress, status, targetDate: "2027-06-30" }, track: null });
  const trackLink = (track: Partial<NonNullable<FocusLink["track"]>>): FocusLink => ({
    focusId: "f",
    source: "learning_track",
    goal: null,
    track: { kind: "ielts", currentLevel: null, targetLevel: null, currentScore: null, targetScore: null, baselineScore: null, progress: 0, creditsDone: 0, creditsTotal: 0, ...track },
  });

  it("the form's kind select encodes kind + source", () => {
    expect(parseFocusMode("target")).toEqual({ kind: "target", source: "manual", sourceId: null });
    expect(parseFocusMode("ongoing")).toEqual({ kind: "ongoing", source: "manual", sourceId: null });
    expect(parseFocusMode(`goal:${goalId}`)).toEqual({ kind: "target", source: "goal", sourceId: goalId });
    expect(parseFocusMode("goal:")).toBeNull();
    expect(focusModeValue({ kind: "target", source: "learning_track", sourceId: trackId })).toBe(`learning_track:${trackId}`);
  });

  it("a synced target needs no typed progress and stores 0", () => {
    const parsed = focusAreaInputSchema.parse({ title: "Career", description: "", contentLocale: "en", sortOrder: "0", isPublic: "on", mode: `goal:${goalId}`, progress: "", currentLabel: "", targetLabel: "" });
    expect(parsed).toMatchObject({ kind: "target", source: "goal", sourceId: goalId, progress: 0 });
  });

  it("takes progress and due date from the goal; a completed goal is 100%", () => {
    expect(focusView({ ...base, source: "goal" }, goalLink(40))).toMatchObject({ progress: 40, due: "2027-06-30", synced: "goal" });
    expect(focusView({ ...base, source: "goal" }, goalLink(80, "completed"))).toMatchObject({ progress: 100, due: null });
  });

  it("takes level and score progress from a learning track", () => {
    const v = focusView({ ...base, source: "learning_track" }, trackLink({ currentLevel: "Band 6.5", targetLevel: "Band 7.5", currentScore: 6.5, targetScore: 7.5, baselineScore: 5.5 }));
    expect(v).toMatchObject({ from: "Band 6.5", to: "Band 7.5", progress: 50 });
  });

  it("a Master's track counts completed credits", () => {
    expect(focusView({ ...base, source: "learning_track" }, trackLink({ kind: "masters", creditsDone: 12, creditsTotal: 48 }))).toMatchObject({ progress: 25, from: "12/48", to: "" });
  });

  it("falls back to the typed values when the link is gone (deleted or private)", () => {
    expect(focusView({ ...base, source: "goal" }, null)).toMatchObject({ progress: 10, from: "typed", synced: "manual" });
    expect(focusView({ ...base, source: "goal" }, { focusId: "f", source: "goal", goal: null, track: null })).toMatchObject({ synced: "manual" });
  });
});
