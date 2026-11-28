"use client";

import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { usePathname, useRouter } from "@/i18n/navigation";

export function LocaleSwitcher() {
  const t = useTranslations("common");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [pending, start] = useTransition();
  const next = locale === "en" ? "vi" : "en";

  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() => start(() => router.replace(pathname, { locale: next }))}
      aria-label={`${t("language")}: ${next.toUpperCase()}`}
    >
      <Languages />
      <span className="font-mono text-xs uppercase">{next}</span>
    </Button>
  );
}
