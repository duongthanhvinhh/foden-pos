import type { Clock } from "@/core/clock";
import { NotFoundError } from "@/core/errors";
import {
  metricTotals,
  parseMetrics,
  sportStats,
  type SportInput,
  type SportMetricInput,
  type SportMetricRepository,
  type SportRepository,
  type SportSessionRepository,
} from "../domain/sport";

export class SportService {
  constructor(
    private readonly sports: SportRepository,
    private readonly metrics: SportMetricRepository,
    private readonly sessions: SportSessionRepository,
    private readonly clock: Clock,
  ) {}

  listSports() {
    return this.sports.list({ orderBy: [{ field: "name" }] });
  }
  saveSport(id: string | null, input: SportInput) {
    return id ? this.sports.update(id, input) : this.sports.create(input);
  }
  deleteSport(id: string) {
    return this.sports.delete(id);
  }

  saveMetric(id: string | null, input: SportMetricInput) {
    return id ? this.metrics.update(id, input) : this.metrics.create(input);
  }
  deleteMetric(id: string) {
    return this.metrics.delete(id);
  }

  /** Metric values are validated against the sport's own definitions (dynamic schema). */
  async saveSession(
    id: string | null,
    base: { sportId: string; sessionDate: string; durationMinutes: number; location: string | null; notes: string | null },
    rawMetrics: Record<string, unknown>,
  ) {
    const sport = await this.sports.findById(base.sportId);
    if (!sport) throw new NotFoundError("Sport", base.sportId);
    const definitions = await this.metrics.list({ where: { sportId: sport.id } });
    const input = { ...base, metrics: parseMetrics(definitions, rawMetrics) };
    return id ? this.sessions.update(id, input) : this.sessions.create(input);
  }

  deleteSession(id: string) {
    return this.sessions.delete(id);
  }

  async overview() {
    const [sports, metrics, sessions] = await Promise.all([
      this.listSports(),
      this.metrics.list({ orderBy: [{ field: "sortOrder" }] }),
      this.sessions.list({ orderBy: [{ field: "sessionDate", ascending: false }], limit: 1000 }),
    ]);
    const stats = sportStats(sessions, this.clock.today());
    return {
      today: this.clock.today(),
      sports: sports.map((sport) => {
        const defs = metrics.filter((m) => m.sportId === sport.id);
        const own = sessions.filter((s) => s.sportId === sport.id);
        return { sport, metrics: defs, totals: metricTotals(own, defs), sessions: own.length, minutes: own.reduce((s, x) => s + x.durationMinutes, 0) };
      }),
      sessions,
      stats,
      favoriteSport: sports.find((s) => s.id === stats.favoriteSportId) ?? null,
    };
  }
}
