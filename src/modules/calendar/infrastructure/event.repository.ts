import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SupabaseCrudRepository } from "@/infrastructure/supabase/repository";
import { calendarEventSchema, type CalendarEvent, type CalendarEventInput, type CalendarEventRepository } from "../domain/event";

export const createCalendarEventRepository = (db: SupabaseClient): CalendarEventRepository =>
  new SupabaseCrudRepository<CalendarEvent, Partial<CalendarEventInput>>(db, "events", calendarEventSchema, "Event");
