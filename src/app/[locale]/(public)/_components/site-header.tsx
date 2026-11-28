import { useTranslations } from "next-intl";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Link } from "@/i18n/navigation";

// "Blog" links to the full /blog page (rendered separately below), so there is no duplicate anchor for it.
const anchors = ["about", "interests", "focus", "journey", "learning", "contact"] as const;

export function SiteHeader() {
  const t = useTranslations("nav");
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/75 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="grid size-7 place-items-center rounded-lg bg-primary-strong text-xs font-bold text-primary-foreground">OS</span> {/* i18n-ignore: brand */}
          <span className="hidden sm:inline">POS</span> {/* i18n-ignore: brand */}
        </Link>
        <nav aria-label={t("primaryNav")} className="hidden flex-1 items-center gap-1 lg:flex">
          {anchors.map((a) => (
            <Link key={a} href={`/#${a}`} className="rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
              {t(a)}
            </Link>
          ))}
          <Link href="/blog" className="rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
            {t("blog")}
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <Link href="/blog" className="rounded-md px-2.5 py-1.5 text-sm text-muted-foreground hover:text-foreground lg:hidden">
            {t("blog")}
          </Link>
          <LocaleSwitcher />
          <ThemeToggle />
          <Link href="/dashboard" className="ml-1 hidden rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-secondary sm:inline-flex">
            {t("dashboard")}
          </Link>
        </div>
      </div>
    </header>
  );
}
