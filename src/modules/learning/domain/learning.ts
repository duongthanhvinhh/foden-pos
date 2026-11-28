import { z } from "zod";
import { addDays, aggregateByBucket, dailySeries, startOfMonth, startOfWeek, type IsoDate } from "@/core/dates";
import { entityBase, nullableNumber, nullableString } from "@/core/entity";
import type { CrudRepository } from "@/core/repository";
import { clamp } from "@/core/utils";
import { fd } from "@/core/validation";
import { contentLocaleSchema } from "@/modules/translation/domain/translation";

export const trackKinds = ["ielts", "chinese", "masters", "custom"] as const;
export type TrackKind = (typeof trackKinds)[number];

export const learningTrackSchema = z.object({
  ...entityBase,
  kind: z.enum(trackKinds),
  name: z.string(),
  currentLevel: nullableString,
  targetLevel: nullableString,
  currentScore: nullableNumber,
  targetScore: nullableNumber,
  baselineScore: nullableNumber,
  progress: z.number().int(),
  targetDate: nullableString,
  isPublic: z.boolean(),
  sortOrder: z.number().int(),
  /** Language the level labels are written in; the other language is a stored translation. */
  contentLocale: contentLocaleSchema.default("en"),
});
export type LearningTrack = z.infer<typeof learningTrackSchema>;

export const learningTrackInputSchema = z.object({
  kind: z.enum(trackKinds),
  name: fd.text(120),
  currentLevel: fd.optionalText(60),
  targetLevel: fd.optionalText(60),
  currentScore: fd.optionalNumber(0, 999),
  targetScore: fd.optionalNumber(0, 999),
  baselineScore: fd.optionalNumber(0, 999),
  progress: fd.int(0, 100).default(0),
  targetDate: fd.optionalDate(),
  isPublic: fd.checkbox(),
  contentLocale: contentLocaleSchema.optional(),
});
export type LearningTrackInput = z.infer<typeof learningTrackInputSchema>;

export const subjectStatuses = ["planned", "in_progress", "completed"] as const;
export const learningSubjectSchema = z.object({
  ...entityBase,
  trackId: z.string().uuid(),
  name: z.string(),
  credits: z.coerce.number(),
  grade: nullableNumber,
  status: z.enum(subjectStatuses),
  semester: nullableString,
});
export type LearningSubject = z.infer<typeof learningSubjectSchema>;
export const learningSubjectInputSchema = z.object({
  trackId: fd.uuid(),
  name: fd.text(200),
  credits: z.coerce.number().positive().max(30),
  grade: fd.optionalNumber(0, 10),
  status: z.enum(subjectStatuses),
  semester: fd.optionalText(40),
});
export type LearningSubjectInput = z.infer<typeof learningSubjectInputSchema>;

export const learningLogSchema = z.object({
  ...entityBase,
  trackId: z.string().uuid(),
  loggedOn: z.string(),
  minutes: z.number().int(),
  activity: nullableString,
  notes: nullableString,
});
export type LearningLog = z.infer<typeof learningLogSchema>;
export const learningLogInputSchema = z.object({
  trackId: fd.uuid(),
  loggedOn: fd.date(),
  minutes: fd.int(1, 1440),
  activity: fd.optionalText(120),
  notes: fd.optionalText(2000),
});
export type LearningLogInput = z.infer<typeof learningLogInputSchema>;

export type LearningTrackRepository = CrudRepository<LearningTrack, Partial<LearningTrackInput>>;
export type LearningSubjectRepository = CrudRepository<LearningSubject, Partial<LearningSubjectInput>>;
export type LearningLogRepository = CrudRepository<LearningLog, Partial<LearningLogInput>>;

// ───────────────────────────── Domain rules ─────────────────────────────

/** Credit-weighted GPA on the 10-point scale (Vietnamese system) and its 4-point equivalent. */
export function computeGpa(subjects: readonly LearningSubject[]): { gpa10: number | null; gpa4: number | null } {
  const graded = subjects.filter((s) => s.status === "completed" && s.grade !== null);
  const credits = graded.reduce((s, x) => s + x.credits, 0);
  if (credits === 0) return { gpa10: null, gpa4: null };
  const gpa10 = graded.reduce((s, x) => s + (x.grade ?? 0) * x.credits, 0) / credits;
  const gpa4 = graded.reduce((s, x) => s + toFourPointScale(x.grade ?? 0) * x.credits, 0) / credits;
  return { gpa10: Math.round(gpa10 * 100) / 100, gpa4: Math.round(gpa4 * 100) / 100 };
}

/** Standard Vietnamese university conversion (10 → 4). */
export function toFourPointScale(grade10: number): number {
  if (grade10 >= 8.5) return 4;
  if (grade10 >= 8.0) return 3.5;
  if (grade10 >= 7.0) return 3;
  if (grade10 >= 6.5) return 2.5;
  if (grade10 >= 5.5) return 2;
  if (grade10 >= 5.0) return 1.5;
  if (grade10 >= 4.0) return 1;
  return 0;
}

export function subjectCompletion(subjects: readonly LearningSubject[]): number {
  const total = subjects.reduce((s, x) => s + x.credits, 0);
  if (total === 0) return 0;
  const done = subjects.filter((s) => s.status === "completed").reduce((s, x) => s + x.credits, 0);
  return Math.round((done / total) * 100);
}

/**
 * Progress for score-based tracks (IELTS band, HSK level) from baseline → target.
 * Falls back to the manually maintained `progress` field.
 */
export function trackProgress(track: LearningTrack, subjects: readonly LearningSubject[] = []): number {
  if (track.kind === "masters" && subjects.length > 0) return subjectCompletion(subjects);
  return scoreProgress(track);
}

/** Same rule from aggregated numbers (e.g. read through a database function). */
export function trackProgressFromTotals(
  track: Pick<LearningTrack, "kind" | "currentScore" | "targetScore" | "baselineScore" | "progress">,
  creditsDone: number,
  creditsTotal: number,
): number {
  if (track.kind === "masters" && creditsTotal > 0) return Math.round((creditsDone / creditsTotal) * 100);
  return scoreProgress(track);
}

function scoreProgress(track: Pick<LearningTrack, "currentScore" | "targetScore" | "baselineScore" | "progress">): number {
  const { currentScore: cur, targetScore: target } = track;
  const baseline = track.baselineScore ?? 0;
  if (cur !== null && target !== null && target > baseline) {
    return clamp(Math.round(((cur - baseline) / (target - baseline)) * 100), 0, 100);
  }
  return track.progress;
}

/**
 * Study effort as shown on the public site: how much and how consistently the owner studies,
 * built only from daily totals (no track, note or activity detail). Progress toward each goal
 * lives in Current Focus, so this deliberately has no percentages.
 */
export interface StudyEffort {
  /** Oldest first; the last week is the current, unfinished one. */
  weeks: { start: IsoDate; minutes: number }[];
  last28Days: number;
  weeklyAverage: number;
  activeDays28: number;
  /** Consecutive days with study up to today; today not counted against it until it ends. */
  streak: number;
}

export function studyEffort(days: readonly Pick<LearningLog, "loggedOn" | "minutes">[], today: IsoDate, weekCount = 8): StudyEffort {
  const byDay = new Map<string, number>();
  for (const d of days) if (d.loggedOn <= today) byDay.set(d.loggedOn, (byDay.get(d.loggedOn) ?? 0) + d.minutes);

  const thisWeek = startOfWeek(today);
  const weeks = Array.from({ length: weekCount }, (_, i) => {
    const start = addDays(thisWeek, -7 * (weekCount - 1 - i));
    let minutes = 0;
    for (let d = 0; d < 7; d += 1) minutes += byDay.get(addDays(start, d)) ?? 0;
    return { start, minutes };
  });

  let last28 = 0;
  let active = 0;
  for (let i = 0; i < 28; i += 1) {
    const m = byDay.get(addDays(today, -i)) ?? 0;
    last28 += m;
    if (m > 0) active += 1;
  }

  let streak = 0;
  let day = (byDay.get(today) ?? 0) > 0 ? today : addDays(today, -1);
  while ((byDay.get(day) ?? 0) > 0) {
    streak += 1;
    day = addDays(day, -1);
  }

  return { weeks, last28Days: last28, weeklyAverage: Math.round(last28 / 4), activeDays28: active, streak };
}

export interface StudyTotals {
  today: number;
  week: number;
  month: number;
  last30Days: number;
  allTime: number;
  activeDays30: number;
  dailyAverage30: number;
}

export function studyTotals(logs: readonly Pick<LearningLog, "loggedOn" | "minutes">[], today: IsoDate): StudyTotals {
  const weekStart = startOfWeek(today);
  const monthStart = startOfMonth(today);
  const from30 = addDays(today, -29);
  let todayM = 0,
    week = 0,
    month = 0,
    last30 = 0,
    all = 0;
  const active = new Set<string>();
  for (const l of logs) {
    all += l.minutes;
    if (l.loggedOn > today) continue;
    if (l.loggedOn === today) todayM += l.minutes;
    if (l.loggedOn >= weekStart) week += l.minutes;
    if (l.loggedOn >= monthStart) month += l.minutes;
    if (l.loggedOn >= from30) {
      last30 += l.minutes;
      active.add(l.loggedOn);
    }
  }
  return {
    today: todayM,
    week,
    month,
    last30Days: last30,
    allTime: all,
    activeDays30: active.size,
    dailyAverage30: Math.round(last30 / 30),
  };
}

export function studyHeatmap(logs: readonly Pick<LearningLog, "loggedOn" | "minutes">[], today: IsoDate, days = 182) {
  return dailySeries(logs, (l) => l.loggedOn, (l) => l.minutes, addDays(today, -(days - 1)), today);
}

export function weeklyTrend(logs: readonly Pick<LearningLog, "loggedOn" | "minutes">[]) {
  return aggregateByBucket(logs, (l) => l.loggedOn, (l) => l.minutes, "week");
}

/** Minutes per track for a period, for stacked charts. */
export function minutesByTrack(logs: readonly LearningLog[], tracks: readonly LearningTrack[], from: IsoDate) {
  return tracks.map((t) => ({
    trackId: t.id,
    name: t.name,
    minutes: logs.filter((l) => l.trackId === t.id && l.loggedOn >= from).reduce((s, l) => s + l.minutes, 0),
  }));
}
