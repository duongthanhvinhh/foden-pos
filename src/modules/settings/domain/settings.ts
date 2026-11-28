import { z } from "zod";
import { fd } from "@/core/validation";

export const userSettingsSchema = z.object({
  userId: z.string().uuid(),
  timezone: z.string(),
  locale: z.enum(["en", "vi"]),
  weeklyStudyGoalMinutes: z.number().int(),
  monthlyReadingGoal: z.number().int(),
  weeklySportGoalSessions: z.number().int(),
  aiEnabled: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type UserSettings = z.infer<typeof userSettingsSchema>;

const isValidTimeZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

export const userSettingsInputSchema = z.object({
  timezone: z.string().refine(isValidTimeZone, "Unknown timezone"),
  locale: z.enum(["en", "vi"]),
  weeklyStudyGoalMinutes: fd.int(0, 10080),
  monthlyReadingGoal: fd.int(0, 100),
  weeklySportGoalSessions: fd.int(0, 50),
  aiEnabled: fd.checkbox(),
});
export type UserSettingsInput = z.infer<typeof userSettingsInputSchema>;

export const defaultSettings: Omit<UserSettings, "userId" | "createdAt" | "updatedAt"> = {
  timezone: "Asia/Ho_Chi_Minh",
  locale: "en",
  weeklyStudyGoalMinutes: 600,
  monthlyReadingGoal: 2,
  weeklySportGoalSessions: 3,
  aiEnabled: true,
};

export interface SettingsRepository {
  get(userId: string): Promise<UserSettings | null>;
  upsert(userId: string, input: UserSettingsInput): Promise<UserSettings>;
}
