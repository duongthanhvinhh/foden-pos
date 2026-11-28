import type { Clock } from "@/core/clock";
import type { CalendarService } from "@/modules/calendar/application/calendar.service";
import type { GoalService } from "@/modules/goals/application/goal.service";
import type { HabitService } from "@/modules/habits/application/habit.service";
import type { LearningService } from "@/modules/learning/application/learning.service";
import type { ReadingService } from "@/modules/reading/application/reading.service";
import type { SettingsService } from "@/modules/settings/application/settings.service";
import type { SportService } from "@/modules/sports/application/sport.service";
import { productivityScore, type LifeSnapshot } from "../domain/analytics";

/** Cross-context read model consumed by the dashboard, analytics and the AI layer. */
export class SnapshotService {
  constructor(
    private readonly deps: {
      goals: GoalService;
      learning: LearningService;
      habits: HabitService;
      sports: SportService;
      reading: ReadingService;
      calendar: CalendarService;
      settings: SettingsService;
      clock: Clock;
    },
  ) {}

  async build(): Promise<LifeSnapshot> {
    const { goals, learning, habits, sports, reading, calendar, settings, clock } = this.deps;
    const prefs = await settings.get();
    const [goalOverview, learningDash, habitOverview, sportOverview, readingOverview, calendarOverview] = await Promise.all([
      goals.overview(),
      learning.dashboard(),
      habits.overview(30),
      sports.overview(),
      reading.overview(prefs.monthlyReadingGoal),
      calendar.overview(),
    ]);

    const habitRates = habitOverview.summaries.map((s) => Math.min(100, Math.round((s.thisWeek / s.habit.targetPerWeek) * 100)));
    const habitCompletion = habitRates.length ? Math.round(habitRates.reduce((a, b) => a + b, 0) / habitRates.length) : 0;

    const productivity = productivityScore({
      studyMinutesWeek: learningDash.totals.week,
      studyGoalMinutesWeek: prefs.weeklyStudyGoalMinutes,
      habitCompletion,
      activeGoals: goalOverview.stats.active,
      goalsBehind: goalOverview.stats.behind,
      sportSessionsWeek: sportOverview.stats.weekSessions,
      sportGoalSessionsWeek: prefs.weeklySportGoalSessions,
      readingGoalProgress: readingOverview.stats.monthlyGoalProgress,
    });

    return {
      generatedFor: clock.today(),
      timezone: clock.timeZone,
      study: { ...learningDash.totals, weeklyGoalMinutes: prefs.weeklyStudyGoalMinutes },
      goals: { ...goalOverview.stats, behindTitles: goalOverview.behind.map((g) => g.title) },
      habits: habitOverview.summaries.map((s) => ({
        name: s.habit.name,
        currentStreak: s.current,
        rate30: s.rate30,
        doneToday: s.doneToday,
        thisWeek: s.thisWeek,
        targetPerWeek: s.habit.targetPerWeek,
      })),
      sports: {
        weekSessions: sportOverview.stats.weekSessions,
        weekMinutes: sportOverview.stats.weekMinutes,
        monthSessions: sportOverview.stats.monthSessions,
        totalSessions: sportOverview.stats.totalSessions,
        favoriteSport: sportOverview.favoriteSport?.name ?? null,
        weeklyGoalSessions: prefs.weeklySportGoalSessions,
      },
      reading: {
        ...readingOverview.stats,
        currentlyReading: readingOverview.books
          .filter((b) => b.book.status === "reading")
          .map((b) => ({ title: b.book.title, progress: b.progress })),
      },
      calendar: {
        todayCount: calendarOverview.today.length,
        upcoming: calendarOverview.upcoming.map((e) => ({ title: e.title, startAt: e.startAt, category: e.category })),
      },
      productivity,
    };
  }
}
