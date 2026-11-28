import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SupabaseCrudRepository } from "@/infrastructure/supabase/repository";
import { mapPostgrestError } from "@/infrastructure/supabase/repository";
import {
  habitLogSchema,
  habitSchema,
  type Habit,
  type HabitInput,
  type HabitLog,
  type HabitLogRepository,
  type HabitRepository,
  type LinkedActivity,
  type LinkedActivityReader,
} from "../domain/habit";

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

type Named = { name: string } | { name: string }[] | null;
const nameOf = (n: Named) => (Array.isArray(n) ? (n[0]?.name ?? "") : (n?.name ?? ""));

/** Study sessions (learning_logs) and sport sessions in a date range, for linked habits. */
export class SupabaseLinkedActivityReader implements LinkedActivityReader {
  constructor(private readonly db: SupabaseClient) {}

  async between(from: string, to: string): Promise<LinkedActivity[]> {
    const [study, sport] = await Promise.all([
      this.db.from("learning_logs").select("track_id, logged_on, minutes, learning_tracks(name)").gte("logged_on", from).lte("logged_on", to),
      this.db.from("sport_sessions").select("sport_id, session_date, duration_minutes, sports(name)").gte("session_date", from).lte("session_date", to),
    ]);
    if (study.error) throw mapPostgrestError(study.error, "Study session");
    if (sport.error) throw mapPostgrestError(sport.error, "Sport session");
    return [
      ...(study.data ?? []).map((r) => ({
        source: "learning_track" as const,
        refId: r.track_id as string,
        date: r.logged_on as string,
        minutes: r.minutes as number,
        label: nameOf(r.learning_tracks as Named),
      })),
      ...(sport.data ?? []).map((r) => ({
        source: "sport" as const,
        refId: r.sport_id as string,
        date: r.session_date as string,
        minutes: r.duration_minutes as number,
        label: nameOf(r.sports as Named),
      })),
    ];
  }
}
