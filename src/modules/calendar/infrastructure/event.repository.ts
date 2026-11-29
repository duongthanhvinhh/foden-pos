import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SupabaseCrudRepository } from "@/infrastructure/supabase/repository";
import { calendarEventSchema, type CalendarEvent, type CalendarEventRepository, type CalendarEventWrite } from "../domain/event";

class SupabaseCalendarEventRepository extends SupabaseCrudRepository<CalendarEvent, CalendarEventWrite> implements CalendarEventRepository {
  constructor(db: SupabaseClient) {
    super(db, "events", calendarEventSchema, "Event");
  }

  async listSingles(from: string, to: string): Promise<CalendarEvent[]> {
    const { data, error } = await this.db.from(this.table).select(this.columns).is("recurrence", null).gte("start_at", from).lte("start_at", to).order("start_at");
    if (error) this.fail(error);
    return this.parseMany(data);
  }

  async listSeries(from: string, to: string): Promise<CalendarEvent[]> {
    const { data, error } = await this.db
      .from(this.table)
      .select(this.columns)
      .not("recurrence", "is", null)
      .lte("start_at", to)
      .or(`series_end_at.is.null,series_end_at.gte.${from}`);
    if (error) this.fail(error);
    return this.parseMany(data);
  }

  async listOverrides(seriesIds: readonly string[]): Promise<CalendarEvent[]> {
    if (seriesIds.length === 0) return [];
    const { data, error } = await this.db.from(this.table).select(this.columns).in("recurring_event_id", [...seriesIds]);
    if (error) this.fail(error);
    return this.parseMany(data);
  }

  async deleteOverrides(seriesId: string, from?: string): Promise<void> {
    let q = this.db.from(this.table).delete().eq("recurring_event_id", seriesId);
    if (from) q = q.gte("original_start_at", from);
    const { error } = await q;
    if (error) this.fail(error);
  }
}

export const createCalendarEventRepository = (db: SupabaseClient): CalendarEventRepository => new SupabaseCalendarEventRepository(db);
