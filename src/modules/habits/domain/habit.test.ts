import { describe, expect, it } from "vitest";
import { checkInsThisWeek, completionRate, currentStreak, habitDoneDates, habitLinkValue, longestStreak, parseHabitLink, summarizeHabit, type Habit, type HabitLog, type LinkedActivity } from "./habit";

describe("streaks", () => {
  const dates = ["2026-11-20", "2026-11-21", "2026-11-22", "2026-11-25", "2026-11-26", "2026-11-27"];
  it("current streak continues through yesterday when today is pending", () => expect(currentStreak(dates, "2026-11-28")).toBe(3));
  it("current streak counts today", () => expect(currentStreak([...dates, "2026-11-28"], "2026-11-28")).toBe(4));
  it("breaks after a missed day", () => expect(currentStreak(dates, "2026-11-29")).toBe(0));
  it("longest streak ignores duplicates and order", () => expect(longestStreak([...dates].reverse().concat("2026-11-21"))).toBe(3));
  it("empty", () => {
    expect(currentStreak([], "2026-11-28")).toBe(0);
    expect(longestStreak([])).toBe(0);
  });
});

describe("completion", () => {
  it("rate vs daily target", () => expect(completionRate(["2026-11-01", "2026-11-02"], "2026-11-01", "2026-11-04")).toBe(50));
  it("rate vs weekly target is capped at 100", () => expect(completionRate(["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"], "2026-11-02", "2026-11-08", 3)).toBe(100));
  it("this week", () => expect(checkInsThisWeek(["2026-11-22", "2026-11-23", "2026-11-25"], "2026-11-28")).toBe(2));
});

describe("linked habits", () => {
  const ielts = "11111111-1111-4111-8111-111111111111";
  const chinese = "22222222-2222-4222-8222-222222222222";
  const football = "33333333-3333-4333-8333-333333333333";
  const habit = (linkType: Habit["linkType"], linkId: string | null): Habit => ({
    id: "99999999-9999-4999-8999-999999999999", name: "IELTS", icon: "🇬🇧", color: "#22c55e", targetPerWeek: 7, archived: false, sortOrder: 0,
    linkType, linkId, createdAt: "", updatedAt: "",
  });
  const log = (loggedOn: string): HabitLog => ({ id: loggedOn, habitId: "99999999-9999-4999-8999-999999999999", loggedOn, note: null, createdAt: "", updatedAt: "" });
  const activity: LinkedActivity[] = [
    { source: "learning_track", refId: ielts, date: "2026-11-27", minutes: 30, label: "IELTS" },
    { source: "learning_track", refId: ielts, date: "2026-11-27", minutes: 15, label: "IELTS" },
    { source: "learning_track", refId: ielts, date: "2026-11-28", minutes: 45, label: "IELTS" },
    { source: "learning_track", refId: chinese, date: "2026-11-26", minutes: 20, label: "Chinese" },
    { source: "sport", refId: football, date: "2026-11-25", minutes: 90, label: "Football" },
  ];

  it("a study session on the linked track checks the habit off; other tracks do not", () => {
    const s = summarizeHabit(habit("learning_track", ielts), [log("2026-11-26")], "2026-11-28", activity);
    expect(s.doneToday).toBe(true);
    expect(s.today).toMatchObject({ manual: false, auto: { minutes: 45, labels: ["IELTS"] } });
    expect(s.current).toBe(3); // 26 manual, 27 + 28 from study sessions
    const day27 = s.last7.find((d) => d.date === "2026-11-27");
    expect(day27?.auto?.minutes).toBe(45); // two sessions summed
  });

  it("manual check-ins keep working and a day can be both", () => {
    const s = summarizeHabit(habit("learning_track", ielts), [log("2026-11-28")], "2026-11-28", activity);
    expect(s.today).toMatchObject({ done: true, manual: true });
    expect(s.today.auto).not.toBeNull();
  });

  it("a sport link with no id matches any sport", () => {
    expect(habitDoneDates(habit("sport", null), [], activity)).toEqual(["2026-11-25"]);
    expect(habitDoneDates(habit("sport", ielts), [], activity)).toEqual([]);
  });

  it("an unlinked habit ignores activity", () => {
    expect(summarizeHabit(habit("none", null), [], "2026-11-28", activity).doneToday).toBe(false);
  });

  it("parses the form's link select", () => {
    expect(parseHabitLink("none")).toEqual({ linkType: "none", linkId: null });
    expect(parseHabitLink(`learning_track:${ielts}`)).toEqual({ linkType: "learning_track", linkId: ielts });
    expect(parseHabitLink("sport:")).toEqual({ linkType: "sport", linkId: null });
    expect(parseHabitLink("learning_track:")).toBeNull();
    expect(parseHabitLink("books:x")).toBeNull();
    expect(habitLinkValue({ linkType: "sport", linkId: null })).toBe("sport:");
  });
});
