import { z } from "zod";
import type { Clock } from "@/core/clock";
import { addDays } from "@/core/dates";
import type { SnapshotService } from "@/modules/analytics/application/snapshot.service";
import type { CalendarService } from "@/modules/calendar/application/calendar.service";
import type { GoalService } from "@/modules/goals/application/goal.service";
import { expectedProgress, isBehindSchedule } from "@/modules/goals/domain/goal";
import type { HabitService } from "@/modules/habits/application/habit.service";
import type { LearningService } from "@/modules/learning/application/learning.service";
import type { ReadingService } from "@/modules/reading/application/reading.service";
import type { SportService } from "@/modules/sports/application/sport.service";
import type { ToolCall, ToolDefinition } from "../domain/ai";

const isoDate = { type: "string", description: "Date in YYYY-MM-DD format" };

/** Read-only tools: the model can look at the owner's data, never change it. */
export const toolDefinitions: ToolDefinition[] = [
  {
    name: "get_today_context",
    description:
      "Overall snapshot for today: study totals, goals at risk, habit streaks, sports, reading, today's and upcoming events, and the weekly productivity score. Call this first for summaries or advice.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "get_events",
    description: "Calendar events between two dates (inclusive). Use for questions like 'what do I have today/tomorrow/this week'.",
    parameters: { type: "object", properties: { from: isoDate, to: isoDate }, required: ["from", "to"] },
  },
  {
    name: "get_goals",
    description: "Goals with progress, deadlines, expected progress and whether each is behind schedule.",
    parameters: {
      type: "object",
      properties: { status: { type: "string", enum: ["active", "completed", "archived"] } },
    },
  },
  {
    name: "get_learning_overview",
    description: "Learning tracks (IELTS, Chinese/HSK, Master's degree subjects and GPA) plus study minutes and recent study logs.",
    parameters: { type: "object", properties: { days: { type: "integer", description: "Look-back window for logs, default 30" } } },
  },
  {
    name: "get_habits_overview",
    description: "Habit streaks, completion rates and the last 7 days of check-ins.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "get_sports_overview",
    description: "Sports sessions, totals per sport, metric totals (goals, km, etc.) and weekly trend.",
    parameters: { type: "object", properties: { days: { type: "integer", description: "Look-back window, default 30" } } },
  },
  {
    name: "get_reading_overview",
    description: "Books (reading, completed, wishlist) with progress, notes count and monthly reading goal progress.",
    parameters: { type: "object", properties: {} },
  },
];

const dateArg = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const daysArg = z.number().int().min(1).max(365).optional();

export class ToolExecutor {
  constructor(
    private readonly deps: {
      snapshot: SnapshotService;
      calendar: CalendarService;
      goals: GoalService;
      learning: LearningService;
      habits: HabitService;
      sports: SportService;
      reading: ReadingService;
      clock: Clock;
      monthlyReadingGoal: number;
    },
  ) {}

  async execute({ name, args }: ToolCall): Promise<unknown> {
    const d = this.deps;
    const today = d.clock.today();
    switch (name) {
      case "get_today_context":
        return d.snapshot.build();
      case "get_events": {
        const { from, to } = z.object({ from: dateArg, to: dateArg }).parse(args);
        const events = await d.calendar.listRange(`${from}T00:00:00Z`, `${addDays(to, 1)}T00:00:00Z`);
        return events.map((e) => ({ title: e.title, start: e.startAt, end: e.endAt, allDay: e.allDay, category: e.category, priority: e.priority, description: e.description }));
      }
      case "get_goals": {
        const { status } = z.object({ status: z.enum(["active", "completed", "archived"]).optional() }).parse(args);
        const goals = await d.goals.list(status ? { status } : {});
        return goals.map((g) => ({
          title: g.title,
          horizon: g.horizon,
          category: g.category,
          priority: g.priority,
          status: g.status,
          progress: g.progress,
          targetDate: g.targetDate,
          expectedProgress: expectedProgress(g, today),
          behindSchedule: isBehindSchedule(g, today),
        }));
      }
      case "get_learning_overview": {
        const { days = 30 } = z.object({ days: daysArg }).parse(args);
        const dash = await d.learning.dashboard();
        const from = addDays(today, -days);
        return {
          totals: dash.totals,
          tracks: dash.tracks.map((t) => ({
            name: t.track.name,
            kind: t.track.kind,
            currentLevel: t.track.currentLevel,
            targetLevel: t.track.targetLevel,
            currentScore: t.track.currentScore,
            targetScore: t.track.targetScore,
            targetDate: t.track.targetDate,
            progress: t.computedProgress,
            gpa: t.gpa,
            subjects: t.subjects.map((s) => ({ name: s.name, status: s.status, grade: s.grade, credits: s.credits })),
            minutesThisWeek: t.totals.week,
          })),
          recentLogs: dash.recentLogs.filter((l) => l.loggedOn >= from).map((l) => ({ date: l.loggedOn, minutes: l.minutes, activity: l.activity })),
        };
      }
      case "get_habits_overview": {
        const { summaries } = await d.habits.overview(60);
        return summaries.map((s) => ({ name: s.habit.name, currentStreak: s.current, longestStreak: s.longest, rate30: s.rate30, thisWeek: s.thisWeek, targetPerWeek: s.habit.targetPerWeek, doneToday: s.doneToday }));
      }
      case "get_sports_overview": {
        const { days = 30 } = z.object({ days: daysArg }).parse(args);
        const o = await d.sports.overview();
        const from = addDays(today, -days);
        return {
          stats: { ...o.stats, weeklyTrend: o.stats.weeklyTrend.slice(-8) },
          sports: o.sports.map((s) => ({ name: s.sport.name, sessions: s.sessions, minutes: s.minutes, totals: s.totals })),
          recentSessions: o.sessions
            .filter((s) => s.sessionDate >= from)
            .map((s) => ({ sport: o.sports.find((x) => x.sport.id === s.sportId)?.sport.name, date: s.sessionDate, minutes: s.durationMinutes, metrics: s.metrics })),
        };
      }
      case "get_reading_overview": {
        const o = await d.reading.overview(d.monthlyReadingGoal);
        return {
          stats: o.stats,
          books: o.books.map((b) => ({ title: b.book.title, author: b.book.author, status: b.book.status, progress: b.progress, rating: b.book.rating, notes: b.notes.length })),
        };
      }
      default:
        return { error: `Unknown tool ${name}` };
    }
  }
}
