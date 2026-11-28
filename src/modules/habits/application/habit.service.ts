import type { Clock } from "@/core/clock";
import { addDays } from "@/core/dates";
import { ValidationError } from "@/core/errors";
import {
  habitDoneDates,
  summarizeHabit,
  type HabitInput,
  type HabitLogRepository,
  type HabitRepository,
  type HabitSummary,
  type LinkedActivityReader,
} from "../domain/habit";

export class HabitService {
  constructor(
    private readonly habits: HabitRepository,
    private readonly logs: HabitLogRepository,
    private readonly clock: Clock,
    /** Study/sport sessions that check linked habits off automatically. */
    private readonly activity?: LinkedActivityReader,
  ) {}

  save(id: string | null, input: HabitInput) {
    return id ? this.habits.update(id, input) : this.habits.create(input);
  }

  delete(id: string) {
    return this.habits.delete(id);
  }

  /** Idempotent daily check-in toggle. Future dates are rejected. */
  async toggle(habitId: string, date: string): Promise<{ done: boolean }> {
    if (date > this.clock.today()) throw new ValidationError("Cannot check in for a future date", {}, { key: "futureCheckIn" });
    const existing = await this.logs.findByHabitAndDate(habitId, date);
    if (existing) {
      await this.logs.delete(existing.id);
      return { done: false };
    }
    await this.logs.create({ habitId, loggedOn: date });
    return { done: true };
  }

  /**
   * Habit summaries for the last `days` days. A day counts as done when it has a manual
   * check-in or linked activity (e.g. an IELTS study session for an IELTS-linked habit).
   * `logs` is one entry per habit and done day, for heatmaps.
   */
  async overview(days = 120): Promise<{ summaries: HabitSummary[]; logs: { habitId: string; loggedOn: string }[]; today: string }> {
    const today = this.clock.today();
    const from = addDays(today, -days);
    const [habits, logs] = await Promise.all([
      this.habits.list({ orderBy: [{ field: "sortOrder" }, { field: "createdAt" }] }),
      this.logs.list({ between: { field: "loggedOn", from, to: today } }),
    ]);
    const active = habits.filter((h) => !h.archived);
    const linked = active.some((h) => h.linkType !== "none");
    const activity = linked && this.activity ? await this.activity.between(from, today) : [];
    return {
      today,
      summaries: active.map((h) => summarizeHabit(h, logs, today, activity)),
      logs: active.flatMap((h) => habitDoneDates(h, logs, activity).map((loggedOn) => ({ habitId: h.id, loggedOn }))),
    };
  }

  listAll() {
    return this.habits.list({ orderBy: [{ field: "sortOrder" }] });
  }
}
