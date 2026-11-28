import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { isOwner, refreshSession } from "@/infrastructure/supabase/middleware";

const intlMiddleware = createIntlMiddleware(routing);

const localePattern = new RegExp(`^/(${routing.locales.join("|")})(?=/|$)`);

function stripLocale(pathname: string): { locale: string; path: string } {
  const match = pathname.match(localePattern);
  if (!match?.[1]) return { locale: routing.defaultLocale, path: pathname };
  return { locale: match[1], path: pathname.slice(match[0].length) || "/" };
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // API + auth routes: session refresh only, no locale handling.
  if (pathname.startsWith("/api") || pathname.startsWith("/auth")) {
    const response = NextResponse.next({ request });
    const user = await refreshSession(request, response);
    if (pathname.startsWith("/api/ai") && !isOwner(user)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return response;
  }

  const response = intlMiddleware(request);
  const user = await refreshSession(request, response);
  const { locale, path } = stripLocale(pathname);

  if (path.startsWith("/dashboard") && !isOwner(user)) {
    const prefix = locale === routing.defaultLocale ? "" : `/${locale}`;
    const loginUrl = new URL(`${prefix}/login`, request.url);
    loginUrl.searchParams.set("next", pathname);
    const redirect = NextResponse.redirect(loginUrl);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }

  if (path === "/login" && isOwner(user)) {
    const prefix = locale === routing.defaultLocale ? "" : `/${locale}`;
    return NextResponse.redirect(new URL(`${prefix}/dashboard`, request.url));
  }

  return response;
}

export const config = {
  // Skip Next internals and static files.
  matcher: ["/((?!_next|_vercel|.*\\..*).*)"],
};
