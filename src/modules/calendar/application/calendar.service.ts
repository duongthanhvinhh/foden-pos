import type { Clock } from "@/core/clock";
import { addDays, toIsoDate, type IsoDate } from "@/core/dates";
import { NotFoundError } from "@/core/errors";
import {
  agendaFor,
  calendarStats,
  upcoming,
  type CalendarEvent,
  type CalendarEventInput,
  type CalendarEventRepository,
  type CalendarEventWrite,
  type CalendarItem,
  type EditScope,
  type EventTarget,
} from "../domain/event";
import { countBefore, expandSeries, sameInstant, seriesEndAt, type Recurrence } from "../domain/recurrence";

type EventFields = Pick<CalendarEventInput, "title" | "description" | "category" | "priority" | "allDay">;

const asItem = (e: CalendarEvent): CalendarItem => ({ ...e, key: e.id, seriesId: e.recurringEventId, occurrenceStart: e.originalStartAt });

export class CalendarService {
  constructor(
    private readonly events: CalendarEventRepository,
    private readonly clock: Clock,
  ) {}

  /**
   * Everything on the calendar starting in [from, to] (ISO date-times): one-off events, and every
   * occurrence of repeating events, with single-occurrence changes applied.
   */
  async listRange(from: string, to: string): Promise<CalendarItem[]> {
    const [singles, series] = await Promise.all([this.events.listSingles(from, to), this.events.listSeries(from, to)]);
    const overrides = await this.events.listOverrides(series.map((s) => s.id));

    const replaced = new Set(overrides.map((o) => `${o.recurringEventId}@${Date.parse(o.originalStartAt!)}`));
    const fromDate = new Date(from);
    const toDate = new Date(to);
    const items = new Map<string, CalendarItem>();
    for (const e of singles) items.set(e.id, asItem(e));
    for (const o of overrides) {
      const start = new Date(o.startAt);
      if (start >= fromDate && start <= toDate) items.set(o.id, asItem(o));
    }
    for (const s of series) {
      for (const occ of expandSeries({ startAt: s.startAt, endAt: s.endAt, recurrence: s.recurrence!, excludedStarts: s.excludedStarts }, fromDate, toDate, this.clock.timeZone)) {
        if (occ.start < fromDate) continue;
        const start = occ.start.toISOString();
        if (replaced.has(`${s.id}@${occ.start.getTime()}`)) continue;
        items.set(`${s.id}@${start}`, { ...s, key: `${s.id}@${start}`, startAt: start, endAt: occ.end.toISOString(), seriesId: s.id, occurrenceStart: start });
      }
    }
    return [...items.values()].sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  }

  /** Creates an event, or edits one (for a repeating event: this occurrence, this and following, or all). */
  async save(target: EventTarget | null, input: CalendarEventInput): Promise<CalendarEvent> {
    if (!target) return this.events.create(this.withSeriesEnd(input));
    const row = await this.get(target.id);

    // One-off event (it may become a series by gaining a repeat rule).
    if (!row.recurrence && !row.recurringEventId) return this.events.update(row.id, this.withSeriesEnd(input));

    const series = row.recurringEventId ? await this.get(row.recurringEventId) : row;
    const occurrenceStart = row.recurringEventId ? row.originalStartAt! : (target.occurrenceStart ?? series.startAt);
    const scope: EditScope = target.scope ?? "this";

    if (scope === "this") {
      const fields = { ...pickFields(input), startAt: input.startAt, endAt: input.endAt };
      if (row.recurringEventId) return this.events.update(row.id, fields);
      return this.events.create({ ...fields, recurringEventId: series.id, originalStartAt: occurrenceStart, recurrence: null });
    }
    if (scope === "all" || sameInstant(occurrenceStart, series.startAt)) return this.updateAll(series, occurrenceStart, input);
    return this.splitFrom(series, occurrenceStart, input);
  }

  /** Drag & drop / resize: same as saving the event with only its times changed. */
  async move(target: EventTarget, startAt: string, endAt: string): Promise<CalendarEvent> {
    const row = await this.get(target.id);
    if (!row.recurrence && !row.recurringEventId) return this.events.update(row.id, { startAt, endAt });
    const series = row.recurringEventId ? await this.get(row.recurringEventId) : row;
    const source = row.recurringEventId && (target.scope ?? "this") === "this" ? row : series;
    return this.save(target, { ...pickFields(source), startAt, endAt, recurrence: series.recurrence });
  }

  async delete(target: EventTarget): Promise<void> {
    const row = await this.get(target.id);
    if (!row.recurrence && !row.recurringEventId) return this.events.delete(row.id);

    const series = row.recurringEventId ? await this.get(row.recurringEventId) : row;
    const occurrenceStart = row.recurringEventId ? row.originalStartAt! : (target.occurrenceStart ?? series.startAt);
    const scope: EditScope = target.scope ?? "this";

    if (scope === "all" || (scope === "following" && sameInstant(occurrenceStart, series.startAt))) return this.events.delete(series.id);
    if (scope === "following") {
      await this.endBefore(series, occurrenceStart);
      return;
    }
    if (row.recurringEventId) await this.events.delete(row.id);
    await this.events.update(series.id, { excludedStarts: [...series.excludedStarts, occurrenceStart] });
  }

  async agenda(day: IsoDate = this.clock.today()): Promise<CalendarItem[]> {
    const items = await this.listRange(`${addDays(day, -7)}T00:00:00Z`, `${addDays(day, 1)}T23:59:59Z`);
    return agendaFor(items, day, this.clock.timeZone);
  }

  async overview() {
    const today = this.clock.today();
    const items = await this.listRange(`${addDays(today, -30)}T00:00:00Z`, `${addDays(today, 30)}T23:59:59Z`);
    return {
      today: agendaFor(items, today, this.clock.timeZone),
      tomorrow: agendaFor(items, addDays(today, 1), this.clock.timeZone),
      upcoming: upcoming(items, this.clock.now(), 8),
      stats: calendarStats(items.filter((e) => toIsoDate(new Date(e.startAt), this.clock.timeZone) >= addDays(today, -30) && toIsoDate(new Date(e.startAt), this.clock.timeZone) <= today)),
    };
  }

  // ───────────────────────────── internals ─────────────────────────────

  private async get(id: string): Promise<CalendarEvent> {
    const row = await this.events.findById(id);
    if (!row) throw new NotFoundError("Event", id);
    return row;
  }

  private withSeriesEnd<T extends { startAt: string; endAt: string; recurrence: Recurrence | null }>(e: T): T & { seriesEndAt: string | null } {
    return { ...e, seriesEndAt: e.recurrence ? seriesEndAt({ startAt: e.startAt, endAt: e.endAt, recurrence: e.recurrence }, this.clock.timeZone) : null };
  }

  /** "All events": the edited occurrence's time shift applies to the whole series. */
  private async updateAll(series: CalendarEvent, occurrenceStart: string, input: CalendarEventInput): Promise<CalendarEvent> {
    const shift = Date.parse(input.startAt) - Date.parse(occurrenceStart);
    const startAt = new Date(Date.parse(series.startAt) + shift).toISOString();
    const endAt = new Date(Date.parse(startAt) + (Date.parse(input.endAt) - Date.parse(input.startAt))).toISOString();
    const ruleChanged = JSON.stringify(input.recurrence) !== JSON.stringify(series.recurrence);
    const patch: CalendarEventWrite = { ...pickFields(input), startAt, endAt, recurrence: input.recurrence };

    if (!input.recurrence) {
      // "Does not repeat" on all events: keep just this series' first occurrence as a one-off event.
      await this.events.deleteOverrides(series.id);
      return this.events.update(series.id, { ...patch, seriesEndAt: null, excludedStarts: [] });
    }
    // A new time or rule moves every occurrence, so one-off changes no longer line up: reset them.
    if (shift !== 0 || ruleChanged) {
      await this.events.deleteOverrides(series.id);
      patch.excludedStarts = [];
    }
    return this.events.update(series.id, this.withSeriesEnd({ ...patch, startAt, endAt, recurrence: input.recurrence }));
  }

  /** "This and following": the series ends before the occurrence and a new series starts there. */
  private async splitFrom(series: CalendarEvent, occurrenceStart: string, input: CalendarEventInput): Promise<CalendarEvent> {
    await this.endBefore(series, occurrenceStart);
    let recurrence = input.recurrence;
    // A COUNT carried over unchanged means "the remaining occurrences".
    if (recurrence?.count && recurrence.count === series.recurrence?.count) {
      const done = countBefore({ startAt: series.startAt, recurrence: series.recurrence }, new Date(occurrenceStart), this.clock.timeZone);
      recurrence = { ...recurrence, count: Math.max(1, recurrence.count - done) };
    }
    return this.events.create(this.withSeriesEnd({ ...pickFields(input), startAt: input.startAt, endAt: input.endAt, recurrence }));
  }

  /** Ends a series with the occurrence before `occurrenceStart`, dropping changes made after it. */
  private async endBefore(series: CalendarEvent, occurrenceStart: string): Promise<void> {
    const lastDay = addDays(toIsoDate(new Date(occurrenceStart), this.clock.timeZone), -1);
    const rule = series.recurrence!;
    // Any COUNT still applies; UNTIL can only move earlier.
    const recurrence: Recurrence = { ...rule, until: rule.until && rule.until < lastDay ? rule.until : lastDay };
    await this.events.deleteOverrides(series.id, occurrenceStart);
    await this.events.update(
      series.id,
      this.withSeriesEnd({
        startAt: series.startAt,
        endAt: series.endAt,
        recurrence,
        excludedStarts: series.excludedStarts.filter((s) => Date.parse(s) < Date.parse(occurrenceStart)),
      }),
    );
  }
}

function pickFields(e: EventFields): EventFields {
  return { title: e.title, description: e.description, category: e.category, priority: e.priority, allDay: e.allDay };
}
