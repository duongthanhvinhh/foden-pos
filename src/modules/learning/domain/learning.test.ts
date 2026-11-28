import { describe, expect, it } from "vitest";
import { computeGpa, studyTotals, subjectCompletion, toFourPointScale, trackProgress, type LearningSubject, type LearningTrack } from "./learning";

const base = { id: "00000000-0000-4000-8000-000000000001", createdAt: "", updatedAt: "" };
const subject = (o: Partial<LearningSubject>): LearningSubject => ({ ...base, trackId: base.id, name: "S", credits: 3, grade: null, status: "planned", semester: null, ...o });
const track = (o: Partial<LearningTrack>): LearningTrack => ({
  ...base,
  kind: "ielts",
  name: "IELTS",
  currentLevel: null,
  targetLevel: null,
  currentScore: null,
  targetScore: null,
  baselineScore: null,
  progress: 10,
  targetDate: null,
  isPublic: true,
  sortOrder: 0,
  ...o,
});

describe("GPA", () => {
  it("credit-weights completed, graded subjects only", () => {
    const r = computeGpa([subject({ status: "completed", grade: 9, credits: 3 }), subject({ status: "completed", grade: 7, credits: 1 }), subject({ status: "in_progress", grade: 2 })]);
    expect(r.gpa10).toBe(8.5);
    expect(r.gpa4).toBe(3.75);
  });
  it("null without graded subjects", () => expect(computeGpa([subject({})])).toEqual({ gpa10: null, gpa4: null }));
  it("4-point conversion boundaries", () => {
    expect(toFourPointScale(8.5)).toBe(4);
    expect(toFourPointScale(6.9)).toBe(2.5);
    expect(toFourPointScale(3.9)).toBe(0);
  });
  it("completion by credits", () => expect(subjectCompletion([subject({ status: "completed", credits: 3 }), subject({ credits: 1 })])).toBe(75));
});

describe("trackProgress", () => {
  it("score-based from baseline", () => expect(trackProgress(track({ baselineScore: 5.5, currentScore: 6.5, targetScore: 7.5 }))).toBe(50));
  it("falls back to manual progress", () => expect(trackProgress(track({}))).toBe(10));
  it("masters uses subjects", () => expect(trackProgress(track({ kind: "masters" }), [subject({ status: "completed" }), subject({})])).toBe(50));
});

describe("studyTotals", () => {
  it("buckets by today/week/month and ignores future logs", () => {
    const logs = [
      { loggedOn: "2026-11-28", minutes: 30 },
      { loggedOn: "2026-11-24", minutes: 60 },
      { loggedOn: "2026-11-02", minutes: 15 },
      { loggedOn: "2026-10-31", minutes: 100 },
      { loggedOn: "2026-11-29", minutes: 999 },
    ];
    expect(studyTotals(logs, "2026-11-28")).toMatchObject({ today: 30, week: 90, month: 105, last30Days: 205, activeDays30: 4 });
  });
});
