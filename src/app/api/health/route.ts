import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/infrastructure/env";
import { createSupabasePublicClient } from "@/infrastructure/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  let database: "ok" | "unconfigured" | "error" = "unconfigured";
  if (isSupabaseConfigured()) {
    const { error } = await createSupabasePublicClient().from("blog_categories").select("id", { head: true, count: "exact" }).limit(1);
    database = error ? "error" : "ok";
  }
  const healthy = database !== "error";
  return NextResponse.json({ status: healthy ? "ok" : "degraded", database, latencyMs: Date.now() - started }, { status: healthy ? 200 : 503 });
}
