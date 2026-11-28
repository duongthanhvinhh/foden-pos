import { z } from "zod";
import { addDays, aggregateByBucket, startOfMonth, startOfWeek, type IsoDate } from "@/core/dates";
import { entityBase, nullableString } from "@/core/entity";
import { ValidationError } from "@/core/errors";
import type { CrudRepository } from "@/core/repository";
import { fd } from "@/core/validation";

export const sportSchema = z.object({ ...entityBase, name: z.string(), icon: z.string(), color: z.string() });
export type Sport = z.infer<typeof sportSchema>;
export const sportInputSchema = z.object({
  name: fd.text(80),
  icon: fd.text(8),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});
export type SportInput = z.infer<typeof sportInputSchema>;

export const metricDataTypes = ["number", "text", "boolean"] as const;
export const sportMetricSchema = z.object({
  ...entityBase,
  sportId: z.string().uuid(),
  key: z.string(),
  label: z.string(),
  unit: nullableString,
  dataType: z.enum(metricDataTypes),
  sortOrder: z.number().int(),
});
export type SportMetric = z.infer<typeof sportMetricSchema>;
export const sportMetricInputSchema = z.object({
  sportId: fd.uuid(),
  key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/, "Lowercase letters, digits and underscores only"),
  label: fd.text(60),
  unit: fd.optionalText(20),
  dataType: z.enum(metricDataTypes),
  sortOrder: fd.int(0, 999).default(0),
});
export type SportMetricInput = z.infer<typeof sportMetricInputSchema>;

export type MetricValue = number | string | boolean;
export const sportSessionSchema = z.object({
  ...entityBase,
  sportId: z.string().uuid(),
  sessionDate: z.string(),
  durationMinutes: z.number().int(),
  location: nullableString,
  notes: nullableString,
  metrics: z.record(z.union([z.number(), z.string(), z.boolean()])),
});
export type SportSession = z.infer<typeof sportSessionSchema>;

/** Base fields; metric values arrive as `metric.<key>` form fields. */
export const sportSessionInputSchema = z
  .object({
    sportId: fd.uuid(),
    sessionDate: fd.date(),
    durationMinutes: fd.int(1, 1440),
    location: fd.optionalText(120),
    notes: fd.optionalText(2000),
  })
  .passthrough();
export type SportSessionInput = {
  sportId: string;
  sessionDate: string;
  durationMinutes: number;
  location: string | null;
  notes: string | null;
  metrics: Record<string, MetricValue>;
};

export type SportRepository = CrudRepository<Sport, Partial<SportInput>>;
export type SportMetricRepository = CrudRepository<SportMetric, Partial<SportMetricInput>>;
export type SportSessionRepository = CrudRepository<SportSession, Partial<SportSessionInput>>;

// ───────────────────────────── Domain rules ─────────────────────────────

/** Validates raw form values against the sport's metric definitions (dynamic schema). */
export function parseMetrics(definitions: readonly SportMetric[], raw: Record<string, unknown>): Record<string, MetricValue> {
  const out: Record<string, MetricValue> = {};
  const errors: Record<string, string[]> = {};
  for (const def of definitions) {
    const value = raw[def.key];
    if (def.dataType === "boolean") {
      out[def.key] = value === "on" || value === "true" || value === true;
      continue;
    }
    if (value === undefined || value === null || value === "") continue;
    if (def.dataType === "number") {
      const n = Number(value);
      if (!Number.isFinite(n) || n < 0) {
        errors[`metric.${def.key}`] = [`${def.label} must be a non-negative number`];
        continue;
      }
      out[def.key] = n;
    } else {
      const s = String(value).trim().slice(0, 200);
      if (s) out[def.key] = s;
    }
  }
  if (Object.keys(errors).length) throw new ValidationError("Invalid metric values", errors);
  return out;
}

/** Running pace in min/km, e.g. 5.5 → "5:30". */
export function pace(distanceKm: number, durationMinutes: number): string | null {
  if (distanceKm <= 0 || durationMinutes <= 0) return null;
  const minPerKm = durationMinutes / distanceKm;
  const min = Math.floor(minPerKm);
  const sec = Math.round((minPerKm - min) * 60);
  return sec === 60 ? `${min + 1}:00` : `${min}:${String(sec).padStart(2, "0")}`;
}

/** Calories estimate (MET method) when not recorded: kcal = MET × kg × hours. */
export function estimateCalories(met: number, weightKg: number, durationMinutes: number): number {
  return Math.round(met * weightKg * (durationMinutes / 60));
}

export interface SportStats {
  totalSessions: number;
  totalMinutes: number;
  weekSessions: number;
  weekMinutes: number;
  monthSessions: number;
  monthMinutes: number;
  favoriteSportId: string | null;
  bySport: { sportId: string; sessions: number; minutes: number }[];
  weeklyTrend: { bucket: IsoDate; value: number }[];
  last30Days: number;
}

export function sportStats(sessions: readonly SportSession[], today: IsoDate): SportStats {
  const weekStart = startOfWeek(today);
  const monthStart = startOfMonth(today);
  const from30 = addDays(today, -29);
  const bySport = new Map<string, { sessions: number; minutes: number }>();
  for (const s of sessions) {
    const e = bySport.get(s.sportId) ?? { sessions: 0, minutes: 0 };
    e.sessions += 1;
    e.minutes += s.durationMinutes;
    bySport.set(s.sportId, e);
  }
  const ranking = [...bySport.entries()]
    .map(([sportId, v]) => ({ sportId, ...v }))
    .sort((a, b) => b.sessions - a.sessions || b.minutes - a.minutes);
  const week = sessions.filter((s) => s.sessionDate >= weekStart && s.sessionDate <= today);
  const month = sessions.filter((s) => s.sessionDate >= monthStart && s.sessionDate <= today);
  return {
    totalSessions: sessions.length,
    totalMinutes: sessions.reduce((s, x) => s + x.durationMinutes, 0),
    weekSessions: week.length,
    weekMinutes: week.reduce((s, x) => s + x.durationMinutes, 0),
    monthSessions: month.length,
    monthMinutes: month.reduce((s, x) => s + x.durationMinutes, 0),
    favoriteSportId: ranking[0]?.sportId ?? null,
    bySport: ranking,
    weeklyTrend: aggregateByBucket(sessions, (s) => s.sessionDate, (s) => s.durationMinutes, "week"),
    last30Days: sessions.filter((s) => s.sessionDate >= from30 && s.sessionDate <= today).length,
  };
}

/** Sums every numeric metric for a sport (e.g. total goals, total km). */
export function metricTotals(sessions: readonly SportSession[], definitions: readonly SportMetric[]) {
  return definitions
    .filter((d) => d.dataType !== "text")
    .map((d) => ({
      key: d.key,
      label: d.label,
      unit: d.unit,
      total: sessions.reduce((s, x) => {
        const v = x.metrics[d.key];
        return s + (typeof v === "number" ? v : v === true ? 1 : 0);
      }, 0),
    }));
}
