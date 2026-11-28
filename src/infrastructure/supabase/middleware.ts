import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import type { NextRequest, NextResponse } from "next/server";

/**
 * Refreshes the Supabase session and writes rotated cookies onto `response`.
 * Uses getUser() (server-verified JWT), never getSession(), for authorization.
 */
export async function refreshSession(request: NextRequest, response: NextResponse): Promise<User | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export function isOwner(user: User | null): boolean {
  if (!user?.email) return false;
  const allowed = (process.env.OWNER_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  // Empty allowlist = any authenticated user (sign-ups must then be disabled in Supabase).
  return allowed.length === 0 || allowed.includes(user.email.toLowerCase());
}
