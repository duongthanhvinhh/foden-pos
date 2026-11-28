import type { Clock } from "@/core/clock";
import { addDays, type IsoDate } from "@/core/dates";
import { agendaFor, calendarStats, upcoming, type CalendarEvent, type CalendarEventInput, type CalendarEventRepository } from "../domain/event";

export class CalendarService {
  constructor(
    private readonly events: CalendarEventRepository,
    private readonly clock: Clock,
  ) {}

  /** Events whose start falls in [from, to] (ISO date-times or dates). Padded by a day for multi-day events. */
  listRange(from: string, to: string): Promise<CalendarEvent[]> {
    return this.events.list({ between: { field: "startAt", from, to }, orderBy: [{ field: "startAt" }] });
  }

  save(id: string | null, input: CalendarEventInput): Promise<CalendarEvent> {
    return id ? this.events.update(id, input) : this.events.create(input);
  }

  move(id: string, startAt: string, endAt: string): Promise<CalendarEvent> {
    return this.events.update(id, { startAt, endAt });
  }

  delete(id: string): Promise<void> {
    return this.events.delete(id);
  }

  async agenda(day: IsoDate = this.clock.today()): Promise<CalendarEvent[]> {
    const events = await this.listRange(`${addDays(day, -7)}T00:00:00Z`, `${addDays(day, 1)}T23:59:59Z`);
    return agendaFor(events, day, this.clock.timeZone);
  }

  async overview() {
    const today = this.clock.today();
    const events = await this.listRange(`${addDays(today, -30)}T00:00:00Z`, `${addDays(today, 30)}T23:59:59Z`);
    return {
      today: agendaFor(events, today, this.clock.timeZone),
      tomorrow: agendaFor(events, addDays(today, 1), this.clock.timeZone),
      upcoming: upcoming(events, this.clock.now(), 8),
      stats: calendarStats(events.filter((e) => e.startAt.slice(0, 10) >= addDays(today, -30) && e.startAt.slice(0, 10) <= today)),
    };
  }
}
