import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SupabaseCrudRepository } from "@/infrastructure/supabase/repository";
import { habitLogSchema, habitSchema, type Habit, type HabitInput, type HabitLog, type HabitLogRepository, type HabitRepository } from "../domain/habit";

export const createHabitRepository = (db: SupabaseClient): HabitRepository =>
  new SupabaseCrudRepository<Habit, Partial<HabitInput>>(db, "habits", habitSchema, "Habit");

export class SupabaseHabitLogRepository
  extends SupabaseCrudRepository<HabitLog, { habitId: string; loggedOn: string; note?: string | null }>
  implements HabitLogRepository
{
  constructor(db: SupabaseClient) {
    super(db, "habit_logs", habitLogSchema, "Check-in");
  }

  async findByHabitAndDate(habitId: string, date: string): Promise<HabitLog | null> {
    const { data, error } = await this.db.from("habit_logs").select("*").eq("habit_id", habitId).eq("logged_on", date).maybeSingle();
    if (error) this.fail(error);
    return data ? this.parse(data) : null;
  }
}
