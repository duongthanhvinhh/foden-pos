"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

const order = ["light", "dark", "system"] as const;
const noopSubscribe = () => () => {};

export function ThemeToggle() {
  const t = useTranslations("common");
  const { theme, setTheme } = useTheme();
  // false during SSR/hydration, true on the client: avoids a theme icon mismatch.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);

  const current = (mounted ? theme : "system") as (typeof order)[number];
  const next = order[(order.indexOf(current) + 1) % order.length] ?? "system";
  const Icon = current === "light" ? Sun : current === "dark" ? Moon : Monitor;

  return (
    <Button variant="ghost" size="icon" onClick={() => setTheme(next)} aria-label={`${t("theme")}: ${t(current)}`} title={`${t("theme")}: ${t(current)}`}>
      <Icon />
    </Button>
  );
}
