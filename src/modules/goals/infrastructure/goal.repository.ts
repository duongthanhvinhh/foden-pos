import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SupabaseCrudRepository } from "@/infrastructure/supabase/repository";
import {
  goalProgressSchema,
  goalSchema,
  type Goal,
  type GoalInput,
  type GoalProgress,
  type GoalProgressInput,
  type GoalProgressRepository,
  type GoalRepository,
  type GoalUpdate,
} from "../domain/goal";

export const createGoalRepository = (db: SupabaseClient): GoalRepository =>
  new SupabaseCrudRepository<Goal, GoalInput | GoalUpdate>(db, "goals", goalSchema, "Goal");

export const createGoalProgressRepository = (db: SupabaseClient): GoalProgressRepository =>
  new SupabaseCrudRepository<GoalProgress, GoalProgressInput>(db, "goal_progress", goalProgressSchema, "Goal progress");
