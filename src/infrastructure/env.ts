import "server-only";
import { z } from "zod";

const serverSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),
  SITE_OWNER_ID: z.string().uuid(),
  OWNER_EMAILS: z
    .string()
    .default("")
    .transform((v) => v.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean)),
  // Empty values and template placeholders such as "<optional>" count as "not configured".
  GEMINI_API_KEY: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() && !/^<.*>$/.test(v.trim()) ? v.trim() : undefined)),
  // Aliases track Google's current models, so retired versions (e.g. gemini-2.5-flash for new keys) don't break the app.
  GEMINI_MODEL: z.string().default("gemini-flash-latest"),
  /** Translation: the lite model is fast, highly available and has the larger free quota. */
  GEMINI_TRANSLATION_MODEL: z.string().default("gemini-flash-lite-latest"),
});

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | undefined;

/** Validated lazily so `next build` works without secrets; throws on first real use. */
export function env(): ServerEnv {
  if (cached) return cached;
  const parsed = serverSchema.safeParse(process.env);
  if (!parsed.success) {
    const keys = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid or missing environment variables: ${keys}`);
  }
  cached = parsed.data;
  return cached;
}

/** True when Supabase credentials are present (lets public pages render placeholders at build time). */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("placeholder"),
  );
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
