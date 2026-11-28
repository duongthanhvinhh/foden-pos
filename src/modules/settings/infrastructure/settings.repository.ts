import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { mapPostgrestError } from "@/infrastructure/supabase/repository";
import { entityToRow, rowToEntity } from "@/infrastructure/supabase/mapper";
import { userSettingsSchema, type SettingsRepository, type UserSettings, type UserSettingsInput } from "../domain/settings";

export class SupabaseSettingsRepository implements SettingsRepository {
  constructor(private readonly db: SupabaseClient) {}

  async get(userId: string): Promise<UserSettings | null> {
    const { data, error } = await this.db.from("settings").select("*").eq("user_id", userId).maybeSingle();
    if (error) throw mapPostgrestError(error, "Settings");
    return data ? userSettingsSchema.parse(rowToEntity(data)) : null;
  }

  async upsert(userId: string, input: UserSettingsInput): Promise<UserSettings> {
    const { data, error } = await this.db
      .from("settings")
      .upsert({ user_id: userId, ...entityToRow(input) })
      .select("*")
      .single();
    if (error) throw mapPostgrestError(error, "Settings");
    return userSettingsSchema.parse(rowToEntity(data));
  }
}
