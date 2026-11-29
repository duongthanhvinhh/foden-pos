import { describe, expect, it } from "vitest";
import { fixedClock } from "@/core/clock";
import type { CalendarEvent, CalendarEventInput, CalendarEventRepository, CalendarEventWrite } from "../domain/event";
import { CalendarService } from "./calendar.service";

const VN = "Asia/Ho_Chi_Minh";

/** In-memory repository with the same semantics as the Supabase one. */
class MemoryEvents implements CalendarEventRepository {
  rows = new Map<string, CalendarEvent>();
  private seq = 0;

  async list() {
    return [...this.rows.values()];
  }
  async findById(id: string) {
    return this.rows.get(id) ?? null;
  }
  async count() {
    return this.rows.size;
  }
  async create(input: CalendarEventWrite) {
    const id = `00000000-0000-4000-8000-${String(++this.seq).padStart(12, "0")}`;
    const row = {
      id,
      createdAt: "",
      updatedAt: "",
      description: null,
      recurrence: null,
      seriesEndAt: null,
      excludedStarts: [],
      recurringEventId: null,
      originalStartAt: null,
      ...input,
    } as CalendarEvent;
    this.rows.set(id, row);
    return row;
  }
  async update(id: string, input: Partial<CalendarEventWrite>) {
    const row = { ...this.rows.get(id)!, ...input } as CalendarEvent;
    this.rows.set(id, row);
    return row;
  }
  async delete(id: string) {
    this.rows.delete(id);
    for (const [k, r] of this.rows) if (r.recurringEventId === id) this.rows.delete(k);
  }
  async listSingles(from: string, to: string) {
    return [...this.rows.values()].filter((r) => !r.recurrence && Date.parse(r.startAt) >= Date.parse(from) && Date.parse(r.startAt) <= Date.parse(to));
  }
  async listSeries(from: string, to: string) {
    return [...this.rows.values()].filter((r) => r.recurrence && Date.parse(r.startAt) <= Date.parse(to) && (!r.seriesEndAt || Date.parse(r.seriesEndAt) >= Date.parse(from)));
  }
  async listOverrides(ids: readonly string[]) {
    return [...this.rows.values()].filter((r) => r.recurringEventId && ids.includes(r.recurringEventId));
  }
  async deleteOverrides(seriesId: string, from?: string) {
    for (const [k, r] of this.rows) if (r.recurringEventId === seriesId && (!from || Date.parse(r.originalStartAt!) >= Date.parse(from))) this.rows.delete(k);
  }
}

// Daily 07:00–07:30 (Vietnam) from Mon 2026-11-30.
const gym: CalendarEventInput = {
  title: "Gym",
  description: null,
  category: "sport",
  priority: "medium",
  allDay: false,
  startAt: "2026-11-30T00:00:00.000Z",
  endAt: "2026-11-30T00:30:00.000Z",
  recurrence: { freq: "daily", interval: 1 },
};
const week = ["2026-11-29T17:00:00Z", "2026-12-06T16:59:59Z"] as const;
const DEC_2 = "2026-12-02T00:00:00.000Z";

async function setup() {
  const repo = new MemoryEvents();
  const service = new CalendarService(repo, fixedClock("2026-11-29T03:00:00Z", VN));
  const series = await service.save(null, gym);
  return { repo, service, series };
}
const titles = async (service: CalendarService) => (await service.listRange(...week)).map((e) => `${e.startAt.slice(5, 16)} ${e.title}`);

describe("CalendarService with repeating events", () => {
  it("lists one occurrence per day and keeps one-off events", async () => {
    const { service } = await setup();
    await service.save(null, { ...gym, title: "Dentist", recurrence: null, startAt: "2026-12-01T03:00:00.000Z", endAt: "2026-12-01T04:00:00.000Z" });
    const items = await service.listRange(...week);
    expect(items.filter((e) => e.title === "Gym")).toHaveLength(7);
    expect(new Set(items.map((e) => e.key)).size).toBe(items.length);
    expect(items.find((e) => e.title === "Dentist")?.seriesId).toBeNull();
  });

  it("this event: replaces only that occurrence", async () => {
    const { service, series } = await setup();
    await service.save({ id: series.id, occurrenceStart: DEC_2, scope: "this" }, { ...gym, title: "Gym (late)", startAt: "2026-12-02T11:00:00.000Z", endAt: "2026-12-02T11:30:00.000Z" });
    const list = await titles(service);
    expect(list).toContain("12-02T11:00 Gym (late)");
    expect(list).not.toContain("12-02T00:00 Gym");
    expect(list.filter((t) => t.endsWith(" Gym"))).toHaveLength(6);
  });

  it("this and following: splits the series", async () => {
    const { repo, service, series } = await setup();
    await service.save({ id: series.id, occurrenceStart: DEC_2, scope: "following" }, { ...gym, title: "Run", startAt: "2026-12-02T23:00:00.000Z", endAt: "2026-12-02T23:45:00.000Z" });
    expect(await titles(service)).toEqual([
      "11-30T00:00 Gym",
      "12-01T00:00 Gym",
      "12-02T23:00 Run",
      "12-03T23:00 Run",
      "12-04T23:00 Run",
      "12-05T23:00 Run",
    ]);
    expect(repo.rows.get(series.id)!.recurrence?.until).toBe("2026-12-01");
  });

  it("all events: shifts every occurrence and resets one-off changes", async () => {
    const { service, series } = await setup();
    await service.save({ id: series.id, occurrenceStart: DEC_2, scope: "this" }, { ...gym, title: "Moved", startAt: "2026-12-02T11:00:00.000Z", endAt: "2026-12-02T11:30:00.000Z" });
    // Edit Dec 2 to 06:00 local for all events.
    await service.save({ id: series.id, occurrenceStart: DEC_2, scope: "all" }, { ...gym, startAt: "2026-12-01T23:00:00.000Z", endAt: "2026-12-01T23:30:00.000Z" });
    const list = await titles(service);
    expect(list.every((t) => t.includes("T23:00 Gym"))).toBe(true);
    expect(list).not.toContain("12-02T11:00 Moved");
  });

  it("all events: a title change keeps one-off changes", async () => {
    const { service, series } = await setup();
    await service.save({ id: series.id, occurrenceStart: DEC_2, scope: "this" }, { ...gym, title: "Moved", startAt: "2026-12-02T11:00:00.000Z", endAt: "2026-12-02T11:30:00.000Z" });
    await service.save({ id: series.id, occurrenceStart: "2026-12-03T00:00:00.000Z", scope: "all" }, { ...gym, title: "Workout", startAt: "2026-12-03T00:00:00.000Z", endAt: "2026-12-03T00:30:00.000Z" });
    const list = await titles(service);
    expect(list).toContain("12-02T11:00 Moved");
    expect(list).toContain("12-03T00:00 Workout");
  });

  it("delete: this, following and all", async () => {
    const { repo, service, series } = await setup();
    await service.delete({ id: series.id, occurrenceStart: DEC_2, scope: "this" });
    expect(await titles(service)).not.toContain("12-02T00:00 Gym");
    expect(await titles(service)).toHaveLength(6);

    await service.delete({ id: series.id, occurrenceStart: "2026-12-04T00:00:00.000Z", scope: "following" });
    expect(await titles(service)).toEqual(["11-30T00:00 Gym", "12-01T00:00 Gym", "12-03T00:00 Gym"]);

    await service.delete({ id: series.id, occurrenceStart: "2026-12-01T00:00:00.000Z", scope: "all" });
    expect(repo.rows.size).toBe(0);
  });

  it("deleting a changed occurrence removes it for good", async () => {
    const { service, series } = await setup();
    const override = await service.save({ id: series.id, occurrenceStart: DEC_2, scope: "this" }, { ...gym, title: "Moved", startAt: "2026-12-02T11:00:00.000Z", endAt: "2026-12-02T11:30:00.000Z" });
    await service.delete({ id: override.id, scope: "this" });
    const list = await titles(service);
    expect(list.some((t) => t.startsWith("12-02"))).toBe(false);
  });

  it("dragging an occurrence moves only it by default", async () => {
    const { service, series } = await setup();
    await service.move({ id: series.id, occurrenceStart: DEC_2 }, "2026-12-02T02:00:00.000Z", "2026-12-02T02:30:00.000Z");
    const list = await titles(service);
    expect(list).toContain("12-02T02:00 Gym");
    expect(list.filter((t) => t.includes("T00:00 Gym"))).toHaveLength(6);
  });

  it("splitting a COUNT series keeps the total", async () => {
    const { service } = await setup();
    const counted = await service.save(null, { ...gym, title: "Course", recurrence: { freq: "daily", interval: 1, count: 5 } });
    await service.save({ id: counted.id, occurrenceStart: DEC_2, scope: "following" }, { ...gym, title: "Course", startAt: "2026-12-02T01:00:00.000Z", endAt: "2026-12-02T01:30:00.000Z", recurrence: { freq: "daily", interval: 1, count: 5 } });
    expect((await titles(service)).filter((t) => t.endsWith("Course"))).toHaveLength(5);
  });
});
