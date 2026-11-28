import { describe, expect, it } from "vitest";
import { localizeEntity, translatableFields, type TranslationRecord } from "@/modules/translation/domain/translation";
import { computeGpa, studyTotals, subjectCompletion, toFourPointScale, trackProgress, learningTrackSchema, studyEffort, type LearningSubject, type LearningTrack } from "./learning";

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
  contentLocale: "en",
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

describe("track level labels", () => {
  it("are shown in the reader's language when a translation exists", () => {
    const masters = track({ kind: "masters", name: "Master of IT Management", currentLevel: "Năm 2", targetLevel: "Tốt nghiệp", contentLocale: "vi" });
    const records: TranslationRecord[] = (["currentLevel", "targetLevel"] as const).map((field, i) => ({
      entityType: "learning_track",
      entityId: masters.id,
      field,
      locale: "en",
      sourceLocale: "vi",
      value: ["Year 2", "Graduate"][i] ?? "",
      source: "auto",
      sourceHash: null,
      isPublic: true,
    }));
    expect(translatableFields.learning_track).toEqual(["currentLevel", "targetLevel"]);
    expect(localizeEntity(masters, "vi", "en", records)).toMatchObject({ name: "Master of IT Management", currentLevel: "Year 2", targetLevel: "Graduate" });
    expect(localizeEntity(masters, "vi", "vi", records)).toMatchObject({ currentLevel: "Năm 2", targetLevel: "Tốt nghiệp" });
  });

  it("rows saved before the column existed read as English", () => {
    const { contentLocale: _omit, ...row } = track({});
    expect(learningTrackSchema.parse(row).contentLocale).toBe("en");
  });
});

describe("public study effort", () => {
  const today = "2026-11-28"; // a Saturday; the week starts on Monday 2026-11-23
  const log = (loggedOn: string, minutes: number) => ({ loggedOn, minutes });

  it("totals the last 4 weeks and counts the days studied", () => {
    const e = studyEffort([log("2026-11-28", 30), log("2026-11-28", 15), log("2026-11-20", 60), log("2026-11-01", 45), log("2026-10-31", 999)], today);
    expect(e.last28Days).toBe(150);
    expect(e.activeDays28).toBe(3);
    expect(e.weeklyAverage).toBe(38);
  });

  it("buckets weeks oldest first, ending with the current week", () => {
    const e = studyEffort([log("2026-11-23", 20), log("2026-11-22", 40), log("2026-10-05", 10)], today, 8);
    expect(e.weeks).toHaveLength(8);
    expect(e.weeks.at(-1)).toEqual({ start: "2026-11-23", minutes: 20 });
    expect(e.weeks.at(-2)).toEqual({ start: "2026-11-16", minutes: 40 });
    expect(e.weeks[0]).toEqual({ start: "2026-10-05", minutes: 10 });
  });

  it("a streak survives a today without study yet, and breaks on a missed day", () => {
    expect(studyEffort([log("2026-11-27", 10), log("2026-11-26", 10), log("2026-11-24", 10)], today).streak).toBe(2);
    expect(studyEffort([log("2026-11-28", 10), log("2026-11-27", 10)], today).streak).toBe(2);
    expect(studyEffort([log("2026-11-26", 10)], today).streak).toBe(0);
  });

  it("ignores future-dated logs", () => {
    expect(studyEffort([log("2026-11-29", 50)], today)).toMatchObject({ last28Days: 0, streak: 0 });
  });
});
