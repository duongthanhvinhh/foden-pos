import { createServerClient } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";

/**
 * Identity taken from a verified access token. Only these fields are used for authorization.
 */
export interface AuthUser {
  id: string;
  email?: string;
}

/**
 * Refreshes the Supabase session and writes rotated cookies onto `response`.
 * Uses getClaims(), never getSession(), for authorization: the project signs tokens with an
 * asymmetric key (ES256), so the signature is verified locally against the cached JWKS instead
 * of a round trip to the Auth server on every request.
 */
export async function refreshSession(request: NextRequest, response: NextResponse): Promise<AuthUser | null> {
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

  const { data } = await supabase.auth.getClaims();
  return claimsToUser(data?.claims);
}

export function claimsToUser(claims: { sub?: string; email?: string } | null | undefined): AuthUser | null {
  return claims?.sub ? { id: claims.sub, email: claims.email } : null;
}

export function isOwner(user: AuthUser | null): boolean {
  if (!user?.email) return false;
  const allowed = (process.env.OWNER_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  // Empty allowlist = any authenticated user (sign-ups must then be disabled in Supabase).
  return allowed.length === 0 || allowed.includes(user.email.toLowerCase());
}
