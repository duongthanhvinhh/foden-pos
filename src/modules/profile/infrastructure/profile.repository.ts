import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SupabaseCrudRepository, mapPostgrestError } from "@/infrastructure/supabase/repository";
import { entityToRow, rowToEntity } from "@/infrastructure/supabase/mapper";
import {
  profileCollections,
  profileSchema,
  type CollectionRepositoryFactory,
  type FocusLink,
  type FocusLinkReader,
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

const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

/** Goal / learning-track data behind synced focus areas, via the `public_focus_links` function. */
export class SupabaseFocusLinkReader implements FocusLinkReader {
  constructor(private readonly db: SupabaseClient) {}

  async forOwner(ownerId: string): Promise<FocusLink[]> {
    const { data, error } = await this.db.rpc("public_focus_links", { p_owner: ownerId });
    if (error) {
      // Before migration 0014 the function does not exist: behave as "nothing synced".
      if (error.code === "PGRST202" || error.code === "42883") return [];
      throw mapPostgrestError(error, "Focus area");
    }
    return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
      focusId: String(r.focus_id),
      source: r.source === "goal" ? "goal" : "learning_track",
      goal:
        r.goal_progress === null || r.goal_progress === undefined
          ? null
          : { progress: Number(r.goal_progress), status: String(r.goal_status), targetDate: (r.goal_target_date as string | null) ?? null },
      track:
        r.track_kind === null || r.track_kind === undefined
          ? null
          : {
              ...(r.track_id ? { id: String(r.track_id) } : {}),
              ...(r.track_content_locale === "en" || r.track_content_locale === "vi" ? { contentLocale: r.track_content_locale } : {}),
              kind: r.track_kind as NonNullable<FocusLink["track"]>["kind"],
              currentLevel: (r.track_current_level as string | null) ?? null,
              targetLevel: (r.track_target_level as string | null) ?? null,
              currentScore: num(r.track_current_score),
              targetScore: num(r.track_target_score),
              baselineScore: num(r.track_baseline_score),
              progress: Number(r.track_progress ?? 0),
              creditsDone: Number(r.subject_credits_done ?? 0),
              creditsTotal: Number(r.subject_credits_total ?? 0),
            },
    }));
  }
}
