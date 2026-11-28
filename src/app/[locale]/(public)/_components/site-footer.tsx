import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export function SiteFooter() {
  const t = useTranslations("nav");
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:px-6">
        <p>© {new Date().getFullYear()} · Personal Operating System</p>
        <nav className="flex gap-4" aria-label="Footer">
          <Link href="/blog" className="hover:text-foreground">{t("blog")}</Link>
          <Link href="/#contact" className="hover:text-foreground">{t("contact")}</Link>
          <Link href="/login" className="hover:text-foreground">{t("login")}</Link>
        </nav>
      </div>
    </footer>
  );
}
