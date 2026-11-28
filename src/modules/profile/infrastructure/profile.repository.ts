import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SupabaseCrudRepository, mapPostgrestError } from "@/infrastructure/supabase/repository";
import { entityToRow, rowToEntity } from "@/infrastructure/supabase/mapper";
import {
  profileCollections,
  profileSchema,
  type CollectionRepositoryFactory,
  type Profile,
  type ProfileCollectionKey,
  type ProfileRepository,
} from "../domain/profile";

export const collectionTables: Record<ProfileCollectionKey, string> = {
  educations: "educations",
  languages: "languages",
  certificates: "certificates",
  achievements: "achievements",
  socialLinks: "social_links",
  timelineEvents: "timeline_events",
  interestAreas: "interest_areas",
  focusAreas: "focus_areas",
};

export class SupabaseProfileRepository implements ProfileRepository {
  constructor(private readonly db: SupabaseClient) {}

  async get(id: string): Promise<Profile | null> {
    const { data, error } = await this.db.from("profiles").select("*").eq("id", id).maybeSingle();
    if (error) throw mapPostgrestError(error, "Profile");
    return data ? profileSchema.parse(rowToEntity(data)) : null;
  }

  async update(id: string, input: Parameters<ProfileRepository["update"]>[1]): Promise<Profile> {
    const { data, error } = await this.db
      .from("profiles")
      .update(entityToRow(input as Record<string, unknown>))
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw mapPostgrestError(error, "Profile");
    return profileSchema.parse(rowToEntity(data));
  }
}

export const supabaseCollectionRepositories =
  (db: SupabaseClient): CollectionRepositoryFactory =>
  (key) => {
    const def = profileCollections[key];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return new SupabaseCrudRepository(db, collectionTables[key], def.entity as any, def.label) as any;
  };
