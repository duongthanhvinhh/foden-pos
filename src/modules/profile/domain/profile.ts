import { z } from "zod";
import { entityBase, nullableString } from "@/core/entity";
import type { CrudRepository } from "@/core/repository";
import { fd } from "@/core/validation";
import { trackProgressFromTotals, type LearningTrack } from "@/modules/learning/domain/learning";
import { contentLocaleSchema, type ContentLocale, type TranslatableEntity } from "@/modules/translation/domain/translation";

// ───────────────────────────── Profile (aggregate root) ─────────────────────────────
export const profileSchema = z.object({
  id: z.string().uuid(),
  fullName: z.string(),
  headline: z.string(),
  tagline: z.string(),
  bio: z.string(),
  careerSummary: z.string(),
  /** Language the owner wrote the text fields in; the other language is machine-translated. */
  contentLocale: contentLocaleSchema,
  /** The owner's crop, shown in the round avatar. */
  avatarUrl: nullableString,
  /** The full, uncropped photo, shown when a visitor opens the avatar (migration 0011). */
  avatarOriginalUrl: nullableString.default(null),
  cvUrl: nullableString,
  email: nullableString,
  phone: nullableString,
  location: nullableString,
  birthDate: nullableString,
  isPublic: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Profile = z.infer<typeof profileSchema>;

export const profileInputSchema = z.object({
  fullName: fd.text(120),
  headline: fd.text(120),
  tagline: fd.textOrEmpty(300),
  bio: fd.textOrEmpty(3000),
  careerSummary: fd.textOrEmpty(3000),
  contentLocale: contentLocaleSchema,
  email: z.preprocess((v) => (v === "" ? null : v), z.string().email().nullable()),
  phone: fd.optionalText(40),
  location: fd.optionalText(120),
  birthDate: fd.optionalDate(),
  isPublic: fd.checkbox(),
});
export type ProfileInput = z.infer<typeof profileInputSchema>;

export interface ProfileRepository {
  get(id: string): Promise<Profile | null>;
  update(id: string, input: Partial<ProfileInput & { avatarUrl: string | null; avatarOriginalUrl: string | null; cvUrl: string | null }>): Promise<Profile>;
}

export function ageOn(birthDate: string | null, today: Date = new Date()): number | null {
  if (!birthDate) return null;
  const [y, m, d] = birthDate.split("-").map(Number) as [number, number, number];
  let age = today.getFullYear() - y;
  const beforeBirthday = today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d);
  if (beforeBirthday) age -= 1;
  return age;
}

// ───────────────────────────── Profile collections ─────────────────────────────
const sortAndVisibility = { sortOrder: z.number().int(), isPublic: z.boolean() };
const sortAndVisibilityInput = { sortOrder: fd.int(0, 9999).default(0), isPublic: fd.checkbox() };
const writtenIn = { contentLocale: contentLocaleSchema };

export const educationSchema = z.object({
  ...entityBase,
  institution: z.string(),
  degree: z.string(),
  field: nullableString,
  startYear: z.number().int().nullable(),
  endYear: z.number().int().nullable(),
  status: z.enum(["completed", "in_progress"]),
  description: nullableString,
  ...writtenIn,
  ...sortAndVisibility,
});
export const educationInputSchema = z.object({
  institution: fd.text(200),
  degree: fd.text(200),
  field: fd.optionalText(200),
  startYear: fd.optionalInt(1950, 2100),
  endYear: fd.optionalInt(1950, 2100),
  status: z.enum(["completed", "in_progress"]),
  description: fd.optionalText(2000),
  ...writtenIn,
  ...sortAndVisibilityInput,
});

export const languageSchema = z.object({
  ...entityBase,
  name: z.string(),
  level: z.string(),
  certificate: nullableString,
  score: nullableString,
  target: nullableString,
  ...sortAndVisibility,
});
export const languageInputSchema = z.object({
  name: fd.text(100),
  level: fd.textOrEmpty(100),
  certificate: fd.optionalText(100),
  score: fd.optionalText(40),
  target: fd.optionalText(100),
  ...sortAndVisibilityInput,
});

export const certificateSchema = z.object({
  ...entityBase,
  name: z.string(),
  issuer: nullableString,
  issuedAt: nullableString,
  url: nullableString,
  ...sortAndVisibility,
});
export const certificateInputSchema = z.object({
  name: fd.text(200),
  issuer: fd.optionalText(200),
  issuedAt: fd.optionalDate(),
  url: fd.url(),
  ...sortAndVisibilityInput,
});

export const achievementSchema = z.object({
  ...entityBase,
  title: z.string(),
  description: nullableString,
  achievedAt: nullableString,
  ...writtenIn,
  ...sortAndVisibility,
});
export const achievementInputSchema = z.object({
  title: fd.text(200),
  description: fd.optionalText(2000),
  achievedAt: fd.optionalDate(),
  ...writtenIn,
  ...sortAndVisibilityInput,
});

export const socialPlatforms = ["github", "linkedin", "facebook", "email", "x", "youtube", "website", "other"] as const;
export const socialLinkSchema = z.object({
  ...entityBase,
  platform: z.enum(socialPlatforms),
  url: z.string(),
  label: nullableString,
  ...sortAndVisibility,
});
export const socialLinkInputSchema = z
  .object({
    platform: z.enum(socialPlatforms),
    url: fd.text(500),
    label: fd.optionalText(80),
    ...sortAndVisibilityInput,
  })
  .superRefine((v, ctx) => {
    const ok = v.platform === "email" ? /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.url.replace(/^mailto:/, "")) : /^https?:\/\//.test(v.url);
    if (!ok) ctx.addIssue({ code: "custom", path: ["url"], message: v.platform === "email" ? "Invalid email" : "Must start with http(s)://" });
  });

const translatableEntity = {
  title: z.string(),
  description: z.string(),
  ...writtenIn,
};
const translatableInput = {
  title: fd.text(200),
  description: fd.textOrEmpty(2000),
  ...writtenIn,
};

export const timelineEventSchema = z.object({
  ...entityBase,
  year: z.number().int(),
  icon: nullableString,
  ...translatableEntity,
  ...sortAndVisibility,
});
export const timelineEventInputSchema = z.object({
  year: fd.int(1950, 2100),
  icon: fd.optionalText(8),
  ...translatableInput,
  ...sortAndVisibilityInput,
});

export const interestAreaSchema = z.object({
  ...entityBase,
  icon: z.string(),
  progress: z.number().int().nullable(),
  ...translatableEntity,
  ...sortAndVisibility,
});
export const interestAreaInputSchema = z.object({
  icon: fd.text(8),
  progress: fd.optionalInt(0, 100),
  ...translatableInput,
  ...sortAndVisibilityInput,
});

/**
 * `target`: a finite goal (IELTS 6.5 → 7.5, 4/12 courses), shown with a progress bar.
 * `ongoing`: continuous work with no end (career, health), shown as "now → next milestone":
 * a percentage would not mean anything there.
 */
export const focusKinds = ["target", "ongoing"] as const;
export type FocusKind = (typeof focusKinds)[number];

/** Where a target's progress comes from: typed by hand, or live from a goal / learning track. */
export const focusSources = ["manual", "goal", "learning_track"] as const;
export type FocusSource = (typeof focusSources)[number];

export const focusAreaSchema = z.object({
  ...entityBase,
  // Defaults keep rows readable before migrations 0012/0014 add the columns.
  kind: z.enum(focusKinds).default("target"),
  /** target: where you are ("6.5", "4/12 courses"); ongoing: what you do now. */
  currentLabel: z.string().default(""),
  /** target: the goal ("7.5", "12 courses"); ongoing: the next milestone. */
  targetLabel: z.string().default(""),
  source: z.enum(focusSources).default("manual"),
  sourceId: z.string().uuid().nullable().default(null),
  progress: z.number().int(),
  ...translatableEntity,
  ...sortAndVisibility,
});

/**
 * The form's single "Kind" select: "target" (manual), "ongoing", "goal:<id>" or
 * "learning_track:<id>" (a target synced from that record).
 */
export function parseFocusMode(value: unknown): { kind: FocusKind; source: FocusSource; sourceId: string | null } | null {
  const raw = typeof value === "string" ? value.trim() : "";
  if (raw === "" || raw === "target") return { kind: "target", source: "manual", sourceId: null };
  if (raw === "ongoing") return { kind: "ongoing", source: "manual", sourceId: null };
  const [source, id = ""] = raw.split(":");
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if ((source === "goal" || source === "learning_track") && uuid.test(id)) return { kind: "target", source, sourceId: id };
  return null;
}

export const focusModeValue = (a: Pick<FocusArea, "kind" | "source" | "sourceId">): string =>
  a.kind === "ongoing" ? "ongoing" : a.source === "manual" || !a.sourceId ? "target" : `${a.source}:${a.sourceId}`;

export const focusAreaInputSchema = z
  .object({
    mode: z.unknown().optional(),
    currentLabel: fd.textOrEmpty(200),
    targetLabel: fd.textOrEmpty(200),
    // Only typed for a manual target; synced and ongoing areas store 0.
    progress: fd.optionalInt(0, 100),
    ...translatableInput,
    ...sortAndVisibilityInput,
  })
  .transform((v, ctx) => {
    const mode = parseFocusMode(v.mode);
    if (!mode) {
      ctx.addIssue({ code: "custom", path: ["mode"], message: "Invalid kind" });
      return z.NEVER;
    }
    const manualTarget = mode.kind === "target" && mode.source === "manual";
    if (manualTarget && v.progress === null) ctx.addIssue({ code: "custom", path: ["progress"], message: "Required for a goal with a target" });
    if (mode.kind === "ongoing" && !v.currentLabel) ctx.addIssue({ code: "custom", path: ["currentLabel"], message: "Describe what you are doing now" });
    const { mode: _mode, ...rest } = v;
    return { ...rest, ...mode, progress: manualTarget ? (v.progress ?? 0) : 0 };
  });

/** Live data behind a synced focus area (read through the `public_focus_links` function). */
export interface FocusLink {
  focusId: string;
  source: "goal" | "learning_track";
  goal: { progress: number; status: string; targetDate: string | null } | null;
  track: {
    /** Present when the database returns it (migration 0015); used to apply the levels' translation. */
    id?: string;
    contentLocale?: ContentLocale;
    kind: LearningTrack["kind"];
    currentLevel: string | null;
    targetLevel: string | null;
    currentScore: number | null;
    targetScore: number | null;
    baselineScore: number | null;
    progress: number;
    creditsDone: number;
    creditsTotal: number;
  } | null;
}

export interface FocusLinkReader {
  forOwner(ownerId: string): Promise<FocusLink[]>;
}

export type FocusView =
  | { kind: "target"; progress: number; from: string; to: string; synced: FocusSource; due: string | null }
  | { kind: "ongoing"; now: string; next: string };

const clampPct = (n: number) => Math.min(100, Math.max(0, Math.round(n)));
const scoreLabel = (level: string | null, score: number | null) => level?.trim() || (score !== null ? String(score) : "");

/**
 * How a focus area is presented: a measurable bar, or "now → next milestone". A synced target
 * takes its numbers from the linked goal or track; when the link is missing (deleted, private)
 * it falls back to what was typed in the form.
 */
export function focusView(
  area: Pick<FocusArea, "kind" | "progress" | "currentLabel" | "targetLabel"> & Partial<Pick<FocusArea, "source">>,
  link?: FocusLink | null,
): FocusView {
  if (area.kind === "ongoing") return { kind: "ongoing", now: area.currentLabel.trim(), next: area.targetLabel.trim() };
  const manual = { kind: "target" as const, progress: clampPct(area.progress), from: area.currentLabel.trim(), to: area.targetLabel.trim(), synced: "manual" as const, due: null };
  if (!link || area.source === "manual" || area.source === undefined) return manual;
  if (link.source === "goal" && link.goal) {
    const done = link.goal.status === "completed";
    return { kind: "target", progress: done ? 100 : clampPct(link.goal.progress), from: "", to: "", synced: "goal", due: done ? null : link.goal.targetDate };
  }
  if (link.source === "learning_track" && link.track) {
    const t = link.track;
    const progress = trackProgressFromTotals(t, t.creditsDone, t.creditsTotal);
    const masters = t.kind === "masters" && t.creditsTotal > 0;
    return {
      kind: "target",
      progress: clampPct(progress),
      // Master's: credits done/total; score tracks: level or score, current → target.
      from: masters ? `${t.creditsDone}/${t.creditsTotal}` : scoreLabel(t.currentLevel, t.currentScore) || manual.from,
      to: masters ? "" : scoreLabel(t.targetLevel, t.targetScore) || manual.to,
      synced: "learning_track",
      due: null,
    };
  }
  return manual;
}

export type Education = z.infer<typeof educationSchema>;
export type Language = z.infer<typeof languageSchema>;
export type Certificate = z.infer<typeof certificateSchema>;
export type Achievement = z.infer<typeof achievementSchema>;
export type SocialLink = z.infer<typeof socialLinkSchema>;
export type TimelineEvent = z.infer<typeof timelineEventSchema>;
export type InterestArea = z.infer<typeof interestAreaSchema>;
export type FocusArea = z.output<typeof focusAreaSchema>;

/** Registry of profile collections: one generic CRUD flow serves all of them. */
export const profileCollections = {
  educations: { entity: educationSchema, input: educationInputSchema, label: "Education", translation: "education" },
  languages: { entity: languageSchema, input: languageInputSchema, label: "Language", translation: null },
  certificates: { entity: certificateSchema, input: certificateInputSchema, label: "Certificate", translation: null },
  achievements: { entity: achievementSchema, input: achievementInputSchema, label: "Achievement", translation: "achievement" },
  socialLinks: { entity: socialLinkSchema, input: socialLinkInputSchema, label: "Social link", translation: null },
  timelineEvents: { entity: timelineEventSchema, input: timelineEventInputSchema, label: "Timeline event", translation: "timeline_event" },
  interestAreas: { entity: interestAreaSchema, input: interestAreaInputSchema, label: "Interest area", translation: "interest_area" },
  focusAreas: { entity: focusAreaSchema, input: focusAreaInputSchema, label: "Focus area", translation: "focus_area" },
} as const satisfies Record<string, { entity: unknown; input: unknown; label: string; translation: TranslatableEntity | null }>;

export type ProfileCollectionKey = keyof typeof profileCollections;
export const profileCollectionKeys = Object.keys(profileCollections) as ProfileCollectionKey[];

export type CollectionEntity<K extends ProfileCollectionKey> = z.infer<(typeof profileCollections)[K]["entity"]>;
export type CollectionInput<K extends ProfileCollectionKey> = z.infer<(typeof profileCollections)[K]["input"]>;

export type CollectionRepositoryFactory = <K extends ProfileCollectionKey>(
  key: K,
) => CrudRepository<CollectionEntity<K>, CollectionInput<K>>;

/** Everything the public portfolio renders, assembled in one read model. */
export interface PublicPortfolio {
  profile: Profile | null;
  educations: Education[];
  languages: Language[];
  certificates: Certificate[];
  achievements: Achievement[];
  socialLinks: SocialLink[];
  timelineEvents: TimelineEvent[];
  interestAreas: InterestArea[];
  focusAreas: FocusArea[];
  /** Live goal/track data for synced focus areas, by focus area id. */
  focusLinks: Record<string, FocusLink>;
}
