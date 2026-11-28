import { describe, expect, it } from "vitest";
import { productivityScore } from "./analytics";

describe("productivityScore", () => {
  it("is 100 when every target is met", () => {
    const r = productivityScore({ studyMinutesWeek: 700, studyGoalMinutesWeek: 600, habitCompletion: 100, activeGoals: 3, goalsBehind: 0, sportSessionsWeek: 4, sportGoalSessionsWeek: 3, readingGoalProgress: 100 });
    expect(r.score).toBe(100);
    expect(r.grade).toBe("excellent");
  });
  it("weights partial progress", () => {
    const r = productivityScore({ studyMinutesWeek: 300, studyGoalMinutesWeek: 600, habitCompletion: 40, activeGoals: 4, goalsBehind: 2, sportSessionsWeek: 0, sportGoalSessionsWeek: 3, readingGoalProgress: 50 });
    expect(r.breakdown).toEqual({ study: 15, habits: 10, goals: 10, sport: 0, reading: 5 });
    expect(r.score).toBe(40);
    expect(r.grade).toBe("needs-attention");
  });
  it("treats zero goals/targets as satisfied", () => {
    const r = productivityScore({ studyMinutesWeek: 0, studyGoalMinutesWeek: 0, habitCompletion: 0, activeGoals: 0, goalsBehind: 0, sportSessionsWeek: 0, sportGoalSessionsWeek: 0, readingGoalProgress: 0 });
    expect(r.breakdown).toMatchObject({ study: 30, goals: 20, sport: 15 });
  });
});
