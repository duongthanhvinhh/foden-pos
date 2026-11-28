"use client";

import { Loader2, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useCommitWatchdog } from "@/components/shared/use-commit-watchdog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter } from "@/i18n/navigation";
import type { AiInsight, InsightKind } from "../domain/ai";

export function InsightCard({ kind, insight, title, aiConfigured, compact }: { kind: InsightKind; insight: AiInsight | null; title: string; aiConfigured: boolean; compact?: boolean }) {
  const t = useTranslations("analytics");
  const d = useTranslations("dashboard");
  const locale = useLocale();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const arm = useCommitWatchdog(pending);

  async function generate() {
    setBusy(true);
    try {
      const res = await fetch("/api/ai/insights", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, locale }) });
      if (!res.ok) throw new Error(((await res.json()) as { error?: string }).error ?? "Failed");
      start(async () => {
        router.refresh();
        arm();
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const c = insight?.content;
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="size-4 text-primary" /> {title}
        </CardTitle>
        <Button size="sm" variant="outline" onClick={generate} disabled={busy || !aiConfigured}>
          {busy ? <Loader2 className="animate-spin" /> : null}
          {insight ? d("regenerate") : d("generate")}
        </Button>
      </CardHeader>
      <CardContent className="text-sm">
        {!aiConfigured ? <p className="text-muted-foreground">{d("aiNotConfigured")}</p> : null}
        {aiConfigured && !c ? <p className="text-muted-foreground">{t("noInsight")}</p> : null}
        {c ? (
          <div className="flex flex-col gap-3">
            <p className="font-medium">{c.headline}</p>
            <p className="text-muted-foreground">{c.summary}</p>
            {!compact ? (
              <div className="grid gap-4 md:grid-cols-3">
                {(
                  [
                    ["highlights", c.highlights],
                    ["concerns", c.concerns],
                    ["recommendations", c.recommendations],
                  ] as const
                ).map(([k, items]) => (
                  <div key={k}>
                    <p className="mb-1 text-xs font-semibold text-muted-foreground uppercase">{t(k)}</p>
                    <ul className="list-disc space-y-1 pl-4">
                      {items.map((x) => <li key={x}>{x}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <ul className="list-disc space-y-1 pl-4">
                {c.recommendations.slice(0, 3).map((x) => <li key={x}>{x}</li>)}
              </ul>
            )}
            <p className="rounded-lg bg-accent px-3 py-2 text-accent-foreground">
              <span className="font-semibold">{t("nextFocus")}:</span> {c.focusForNextPeriod}
            </p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
