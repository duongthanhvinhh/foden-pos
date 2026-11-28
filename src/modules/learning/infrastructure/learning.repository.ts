import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { mapPostgrestError, SupabaseCrudRepository } from "@/infrastructure/supabase/repository";
import {
  learningLogSchema,
  learningSubjectSchema,
  learningTrackSchema,
  type LearningLog,
  type LearningLogInput,
  type LearningLogRepository,
  type LearningSubject,
  type LearningSubjectInput,
  type LearningSubjectRepository,
  type LearningTrack,
  type LearningTrackInput,
  type LearningTrackRepository,
} from "../domain/learning";

export const createLearningTrackRepository = (db: SupabaseClient): LearningTrackRepository =>
  new SupabaseCrudRepository<LearningTrack, Partial<LearningTrackInput>>(db, "learning_tracks", learningTrackSchema, "Learning track");
export const createLearningSubjectRepository = (db: SupabaseClient): LearningSubjectRepository =>
  new SupabaseCrudRepository<LearningSubject, Partial<LearningSubjectInput>>(db, "learning_subjects", learningSubjectSchema, "Subject");
export const createLearningLogRepository = (db: SupabaseClient): LearningLogRepository =>
  new SupabaseCrudRepository<LearningLog, Partial<LearningLogInput>>(db, "learning_logs", learningLogSchema, "Study log");

/** Public aggregate (no notes) through the security-definer RPC. */
export async function fetchPublicStudyMinutes(db: SupabaseClient, ownerId: string, days: number) {
  const { data, error } = await db.rpc("public_study_minutes", { p_owner: ownerId, p_days: days });
  if (error) throw mapPostgrestError(error, "Study minutes");
  return ((data ?? []) as { day: string; minutes: number }[]).map((r) => ({ loggedOn: r.day, minutes: Number(r.minutes) }));
}
