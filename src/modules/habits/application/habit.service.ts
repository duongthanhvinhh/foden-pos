import type { Clock } from "@/core/clock";
import { addDays } from "@/core/dates";
import { ValidationError } from "@/core/errors";
import { summarizeHabit, type HabitInput, type HabitLogRepository, type HabitRepository, type HabitSummary } from "../domain/habit";

export class HabitService {
  constructor(
    private readonly habits: HabitRepository,
    private readonly logs: HabitLogRepository,
    private readonly clock: Clock,
  ) {}

  save(id: string | null, input: HabitInput) {
    return id ? this.habits.update(id, input) : this.habits.create(input);
  }

  delete(id: string) {
    return this.habits.delete(id);
  }

  /** Idempotent daily check-in toggle. Future dates are rejected. */
  async toggle(habitId: string, date: string): Promise<{ done: boolean }> {
    if (date > this.clock.today()) throw new ValidationError("Cannot check in for a future date");
    const existing = await this.logs.findByHabitAndDate(habitId, date);
    if (existing) {
      await this.logs.delete(existing.id);
      return { done: false };
    }
    await this.logs.create({ habitId, loggedOn: date });
    return { done: true };
  }

  async overview(days = 120): Promise<{ summaries: HabitSummary[]; logs: { habitId: string; loggedOn: string }[]; today: string }> {
    const today = this.clock.today();
    const [habits, logs] = await Promise.all([
      this.habits.list({ orderBy: [{ field: "sortOrder" }, { field: "createdAt" }] }),
      this.logs.list({ between: { field: "loggedOn", from: addDays(today, -days), to: today } }),
    ]);
    return {
      today,
      summaries: habits.filter((h) => !h.archived).map((h) => summarizeHabit(h, logs, today)),
      logs: logs.map((l) => ({ habitId: l.habitId, loggedOn: l.loggedOn })),
    };
  }

  listAll() {
    return this.habits.list({ orderBy: [{ field: "sortOrder" }] });
  }
}
