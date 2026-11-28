import type { Clock } from "@/core/clock";
import { NotFoundError } from "@/core/errors";
import {
  applyProgress,
  goalStats,
  isBehindSchedule,
  type Goal,
  type GoalInput,
  type GoalProgress,
  type GoalProgressInput,
  type GoalProgressRepository,
  type GoalRepository,
} from "../domain/goal";

export type GoalFilter = { status?: Goal["status"]; horizon?: Goal["horizon"] };

export class GoalService {
  constructor(
    private readonly goals: GoalRepository,
    private readonly progress: GoalProgressRepository,
    private readonly clock: Clock,
  ) {}

  list(filter: GoalFilter = {}): Promise<Goal[]> {
    return this.goals.list({
      where: { ...(filter.status && { status: filter.status }), ...(filter.horizon && { horizon: filter.horizon }) },
      orderBy: [{ field: "status" }, { field: "targetDate" }, { field: "createdAt", ascending: false }],
    });
  }

  async get(id: string): Promise<Goal> {
    const goal = await this.goals.findById(id);
    if (!goal) throw new NotFoundError("Goal", id);
    return goal;
  }

  async save(id: string | null, input: GoalInput): Promise<Goal> {
    if (!id) {
      const created = await this.goals.create(input);
      return created.progress === 100 ? this.goals.update(created.id, applyProgress(created, 100, this.clock.now())) : created;
    }
    const existing = await this.get(id);
    return this.goals.update(id, { ...input, ...applyProgress(existing, input.progress, this.clock.now()) });
  }

  delete(id: string): Promise<void> {
    return this.goals.delete(id);
  }

  async recordProgress(input: GoalProgressInput): Promise<Goal> {
    const goal = await this.get(input.goalId);
    await this.progress.create(input);
    return this.goals.update(goal.id, applyProgress(goal, input.value, this.clock.now()));
  }

  async complete(id: string): Promise<Goal> {
    const goal = await this.get(id);
    await this.progress.create({ goalId: id, value: 100, note: "Marked complete" });
    return this.goals.update(id, applyProgress(goal, 100, this.clock.now()));
  }

  async setArchived(id: string, archived: boolean): Promise<Goal> {
    const goal = await this.get(id);
    const status: Goal["status"] = archived ? "archived" : goal.progress === 100 ? "completed" : "active";
    return this.goals.update(id, { status });
  }

  history(goalId: string): Promise<GoalProgress[]> {
    return this.progress.list({ where: { goalId }, orderBy: [{ field: "recordedAt", ascending: false }], limit: 50 });
  }

  async overview() {
    const goals = await this.list();
    const today = this.clock.today();
    return {
      goals,
      stats: goalStats(goals, today),
      behind: goals.filter((g) => isBehindSchedule(g, today)),
    };
  }
}
