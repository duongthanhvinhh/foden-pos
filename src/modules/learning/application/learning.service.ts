import type { Clock } from "@/core/clock";
import { addDays, startOfMonth } from "@/core/dates";
import {
  computeGpa,
  minutesByTrack,
  studyHeatmap,
  studyTotals,
  subjectCompletion,
  trackProgress,
  weeklyTrend,
  type LearningLog,
  type LearningLogInput,
  type LearningLogRepository,
  type LearningSubjectInput,
  type LearningSubjectRepository,
  type LearningTrackInput,
  type LearningTrackRepository,
} from "../domain/learning";

export class LearningService {
  constructor(
    private readonly tracks: LearningTrackRepository,
    private readonly subjects: LearningSubjectRepository,
    private readonly logs: LearningLogRepository,
    private readonly clock: Clock,
  ) {}

  listTracks() {
    return this.tracks.list({ orderBy: [{ field: "sortOrder" }, { field: "createdAt" }] });
  }
  saveTrack(id: string | null, input: LearningTrackInput) {
    return id ? this.tracks.update(id, input) : this.tracks.create(input);
  }
  deleteTrack(id: string) {
    return this.tracks.delete(id);
  }

  saveSubject(id: string | null, input: LearningSubjectInput) {
    return id ? this.subjects.update(id, input) : this.subjects.create(input);
  }
  deleteSubject(id: string) {
    return this.subjects.delete(id);
  }

  logStudy(input: LearningLogInput) {
    return this.logs.create(input);
  }
  deleteLog(id: string) {
    return this.logs.delete(id);
  }

  logsSince(from: string): Promise<LearningLog[]> {
    return this.logs.list({ between: { field: "loggedOn", from }, orderBy: [{ field: "loggedOn", ascending: false }] });
  }

  async dashboard() {
    const today = this.clock.today();
    const from = addDays(today, -365);
    const [tracks, subjects, logs] = await Promise.all([
      this.listTracks(),
      this.subjects.list({ orderBy: [{ field: "semester" }, { field: "name" }] }),
      this.logsSince(from),
    ]);
    const enriched = tracks.map((track) => {
      const trackSubjects = subjects.filter((s) => s.trackId === track.id);
      const trackLogs = logs.filter((l) => l.trackId === track.id);
      return {
        track,
        subjects: trackSubjects,
        computedProgress: trackProgress(track, trackSubjects),
        gpa: computeGpa(trackSubjects),
        completion: subjectCompletion(trackSubjects),
        totals: studyTotals(trackLogs, today),
      };
    });
    return {
      today,
      tracks: enriched,
      totals: studyTotals(logs, today),
      heatmap: studyHeatmap(logs, today),
      weekly: weeklyTrend(logs.filter((l) => l.loggedOn >= addDays(today, -7 * 12))),
      byTrackThisMonth: minutesByTrack(logs, tracks, startOfMonth(today)),
      recentLogs: logs.slice(0, 20),
    };
  }
}
