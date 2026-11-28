"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import type { ActionState } from "@/core/action-state";
import { createLogger } from "@/infrastructure/logger";
import { isOwner } from "@/infrastructure/supabase/middleware";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";

const log = createLogger("auth");

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6).max(200),
  next: z.string().optional(),
});

/** Only allow same-origin relative redirects (prevents open redirects). */
function safeNext(next: string | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/dashboard";
  return next;
}

export async function signIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const t = await getTranslations("auth");
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: t("invalid") };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error || !data.user) {
    log.warn("sign-in failed", { reason: error?.code ?? "no user" });
    return { status: "error", message: t("invalid") };
  }
  if (!isOwner(data.user)) {
    await supabase.auth.signOut();
    return { status: "error", message: t("notOwner") };
  }
  redirect(safeNext(parsed.data.next));
}
