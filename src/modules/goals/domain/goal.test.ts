import { describe, expect, it } from "vitest";
import { applyProgress, expectedProgress, goalStats, isBehindSchedule, isOverdue, type Goal } from "./goal";

const goal = (over: Partial<Goal> = {}): Goal => ({
  id: "00000000-0000-4000-8000-000000000001",
  createdAt: "",
  updatedAt: "",
  title: "IELTS 7.5",
  description: null,
  horizon: "long",
  category: "learning",
  priority: "high",
  status: "active",
  progress: 50,
  startDate: "2026-01-01",
  targetDate: "2026-12-31",
  completedAt: null,
  ...over,
});

describe("goal schedule rules", () => {
  it("computes linear expected progress", () => {
    expect(expectedProgress(goal(), "2026-07-02")).toBe(50);
    expect(expectedProgress(goal({ targetDate: null }), "2026-07-02")).toBeNull();
    expect(expectedProgress(goal(), "2025-12-01")).toBe(0);
  });
  it("flags behind schedule beyond tolerance", () => {
    expect(isBehindSchedule(goal({ progress: 45 }), "2026-07-02")).toBe(false);
    expect(isBehindSchedule(goal({ progress: 30 }), "2026-07-02")).toBe(true);
  });
  it("treats overdue goals as behind; completed never", () => {
    expect(isOverdue(goal({ progress: 90 }), "2027-01-02")).toBe(true);
    expect(isBehindSchedule(goal({ progress: 90 }), "2027-01-02")).toBe(true);
    expect(isBehindSchedule(goal({ status: "completed", progress: 10 }), "2027-01-02")).toBe(false);
  });
});

describe("applyProgress", () => {
  const now = new Date("2026-11-28T00:00:00Z");
  it("completes at 100", () => expect(applyProgress(goal(), 100, now)).toEqual({ progress: 100, status: "completed", completedAt: now.toISOString() }));
  it("reopens a completed goal when lowered", () => expect(applyProgress(goal({ status: "completed" }), 80, now).status).toBe("active"));
  it("keeps archived status and clamps", () => expect(applyProgress(goal({ status: "archived" }), 140, now)).toMatchObject({ progress: 100 }));
});

describe("goalStats", () => {
  it("aggregates", () => {
    const s = goalStats([goal({ progress: 20 }), goal({ progress: 60 }), goal({ status: "completed", progress: 100 }), goal({ status: "archived" })], "2026-07-02");
    expect(s).toMatchObject({ total: 4, active: 2, completed: 1, archived: 1, behind: 1, averageProgress: 40, completionRate: 33 });
  });
});
