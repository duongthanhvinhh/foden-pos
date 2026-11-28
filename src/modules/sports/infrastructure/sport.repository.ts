import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SupabaseCrudRepository } from "@/infrastructure/supabase/repository";
import {
  sportMetricSchema,
  sportSchema,
  sportSessionSchema,
  type Sport,
  type SportInput,
  type SportMetric,
  type SportMetricInput,
  type SportMetricRepository,
  type SportRepository,
  type SportSession,
  type SportSessionInput,
  type SportSessionRepository,
} from "../domain/sport";

export const createSportRepository = (db: SupabaseClient): SportRepository =>
  new SupabaseCrudRepository<Sport, Partial<SportInput>>(db, "sports", sportSchema, "Sport");
export const createSportMetricRepository = (db: SupabaseClient): SportMetricRepository =>
  new SupabaseCrudRepository<SportMetric, Partial<SportMetricInput>>(db, "sport_metrics", sportMetricSchema, "Metric");
export const createSportSessionRepository = (db: SupabaseClient): SportSessionRepository =>
  new SupabaseCrudRepository<SportSession, Partial<SportSessionInput>>(db, "sport_sessions", sportSessionSchema, "Session");
