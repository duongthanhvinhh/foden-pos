"use client";

import {
  Activity,
  BarChart3,
  BookOpen,
  Bot,
  Brain,
  CalendarDays,
  CheckCircle2,
  GraduationCap,
  LayoutDashboard,
  Library,
  Menu,
  PenSquare,
  Settings,
  Target,
  UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { cn } from "@/core/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Link, usePathname } from "@/i18n/navigation";

export const navItems = [
  { href: "/dashboard", key: "dashboard", icon: LayoutDashboard },
  { href: "/dashboard/profile", key: "profile", icon: UserRound },
  { href: "/dashboard/goals", key: "goals", icon: Target },
  { href: "/dashboard/calendar", key: "calendar", icon: CalendarDays },
  { href: "/dashboard/learning", key: "learning", icon: GraduationCap },
  { href: "/dashboard/habits", key: "habits", icon: CheckCircle2 },
  { href: "/dashboard/knowledge", key: "knowledge", icon: Brain },
  { href: "/dashboard/blog", key: "blog", icon: PenSquare },
  { href: "/dashboard/reading", key: "reading", icon: Library },
  { href: "/dashboard/sports", key: "sports", icon: Activity },
  { href: "/dashboard/assistant", key: "assistant", icon: Bot },
  { href: "/dashboard/analytics", key: "analytics", icon: BarChart3 },
  { href: "/dashboard/settings", key: "settings", icon: Settings },
] as const;

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  return (
    <nav aria-label={t("dashboardNav")} className="flex flex-col gap-0.5">
      {navItems.map(({ href, key, icon: Icon }) => {
        const active = href === "/dashboard" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
              active ? "bg-background font-medium text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
            )}
          >
            <Icon className={cn("size-4", active && "text-primary")} aria-hidden />
            {t(key)}
          </Link>
        );
      })}
    </nav>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2 px-2.5 font-semibold tracking-tight">
      <span className="grid size-7 place-items-center rounded-lg bg-primary-strong text-xs font-bold text-primary-foreground">OS</span> {/* i18n-ignore: brand */}
      <span>POS</span> {/* i18n-ignore: brand */}
    </Link>
  );
}

function Footer({ email }: { email: string }) {
  const t = useTranslations("nav");
  return (
    <div className="mt-auto flex flex-col gap-2 border-t pt-4">
      <Link href="/" className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-muted-foreground hover:text-foreground">
        <BookOpen className="size-4" /> {t("viewSite")}
      </Link>
      <p className="truncate px-2.5 text-xs text-muted-foreground" title={email}>
        {email}
      </p>
      <form action="/auth/signout" method="post">
        <Button type="submit" variant="outline" size="sm" className="w-full">
          {t("signOut")}
        </Button>
      </form>
    </div>
  );
}

export function DashboardSidebar({ email }: { email: string }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r bg-secondary p-3 lg:flex">
      <div className="pt-2">
        <Brand />
      </div>
      <NavList />
      <Footer email={email} />
    </aside>
  );
}

export function MobileNav({ email }: { email: string }) {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t("menu")}>
          <Menu />
        </Button>
      </DialogTrigger>
      <DialogContent className="top-0 left-0 h-dvh max-h-dvh w-72 max-w-[85vw] translate-x-0 translate-y-0 gap-6 overflow-y-auto rounded-none border-r bg-secondary p-3">
        <DialogTitle className="sr-only">{t("menu")}</DialogTitle>
        <div className="pt-2">
          <Brand />
        </div>
        <NavList onNavigate={() => setOpen(false)} />
        <Footer email={email} />
      </DialogContent>
    </Dialog>
  );
}
