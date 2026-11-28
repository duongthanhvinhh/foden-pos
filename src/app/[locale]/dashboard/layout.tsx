import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { DashboardSidebar, MobileNav } from "@/components/layout/dashboard-nav";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { getAppContainer } from "@/infrastructure/container";
import { isSupabaseConfigured } from "@/infrastructure/env";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// Private, per-user data: never prerender or cache.
export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  if (!isSupabaseConfigured()) {
    const t = await getTranslations("common");
    return <main className="grid min-h-dvh place-items-center p-6 text-center text-sm text-muted-foreground">{t("notConfigured")}</main>;
  }
  const { user } = await getAppContainer();
  const email = user.email ?? "";

  return (
    <div className="flex min-h-dvh bg-background">
      <DashboardSidebar email={email} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur-xl sm:px-6">
          <MobileNav email={email} />
          <div className="ml-auto flex items-center gap-1">
            <LocaleSwitcher />
            <ThemeToggle />
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
