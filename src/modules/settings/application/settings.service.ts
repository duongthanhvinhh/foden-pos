import { defaultSettings, type SettingsRepository, type UserSettings, type UserSettingsInput } from "../domain/settings";

export class SettingsService {
  constructor(
    private readonly repo: SettingsRepository,
    private readonly userId: string,
  ) {}

  async get(): Promise<UserSettings> {
    const existing = await this.repo.get(this.userId);
    if (existing) return existing;
    const now = new Date().toISOString();
    return { ...defaultSettings, userId: this.userId, createdAt: now, updatedAt: now };
  }

  save(input: UserSettingsInput): Promise<UserSettings> {
    return this.repo.upsert(this.userId, input);
  }
}
