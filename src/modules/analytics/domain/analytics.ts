import type { IsoDate } from "@/core/dates";
import { clamp } from "@/core/utils";
import type { GoalStats } from "@/modules/goals/domain/goal";
import type { StudyTotals } from "@/modules/learning/domain/learning";
import type { ReadingStats } from "@/modules/reading/domain/book";
import type { SportStats } from "@/modules/sports/domain/sport";

export interface ProductivityInputs {
  studyMinutesWeek: number;
  studyGoalMinutesWeek: number;
  /** Average 7-day habit completion, 0–100. */
  habitCompletion: number;
  activeGoals: number;
  goalsBehind: number;
  sportSessionsWeek: number;
  sportGoalSessionsWeek: number;
  /** Monthly reading goal progress, 0–100. */
  readingGoalProgress: number;
}

export const productivityWeights = { study: 30, habits: 25, goals: 20, sport: 15, reading: 10 } as const;

export interface ProductivityScore {
  score: number;
  breakdown: Record<keyof typeof productivityWeights, number>;
  grade: "excellent" | "good" | "fair" | "needs-attention";
}

const ratio = (value: number, goal: number) => (goal <= 0 ? 1 : clamp(value / goal, 0, 1));

/**
 * Deterministic, explainable weekly productivity score (0–100).
 * The AI layer explains this number; it never invents its own.
 */
export function productivityScore(i: ProductivityInputs): ProductivityScore {
  const parts = {
    study: ratio(i.studyMinutesWeek, i.studyGoalMinutesWeek),
    habits: clamp(i.habitCompletion / 100, 0, 1),
    goals: i.activeGoals === 0 ? 1 : 1 - i.goalsBehind / i.activeGoals,
    sport: ratio(i.sportSessionsWeek, i.sportGoalSessionsWeek),
    reading: clamp(i.readingGoalProgress / 100, 0, 1),
  };
  const breakdown = Object.fromEntries(
    Object.entries(parts).map(([k, v]) => [k, Math.round(v * productivityWeights[k as keyof typeof parts])]),
  ) as ProductivityScore["breakdown"];
  const score = Object.values(breakdown).reduce((s, v) => s + v, 0);
  const grade = score >= 85 ? "excellent" : score >= 70 ? "good" : score >= 50 ? "fair" : "needs-attention";
  return { score, breakdown, grade };
}

export interface LifeSnapshot {
  generatedFor: IsoDate;
  timezone: string;
  study: StudyTotals & { weeklyGoalMinutes: number };
  goals: GoalStats & { behindTitles: string[] };
  habits: { name: string; currentStreak: number; rate30: number; doneToday: boolean; thisWeek: number; targetPerWeek: number }[];
  sports: Pick<SportStats, "weekSessions" | "weekMinutes" | "monthSessions" | "totalSessions"> & {
    favoriteSport: string | null;
    weeklyGoalSessions: number;
  };
  reading: ReadingStats & { currentlyReading: { title: string; progress: number }[] };
  calendar: { todayCount: number; upcoming: { title: string; startAt: string; category: string }[] };
  productivity: ProductivityScore;
}
