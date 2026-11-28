"use client";

import { Check, Link2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { cn } from "@/core/utils";
import type { HabitDay } from "../domain/habit";
import { toggleHabit } from "./actions";

/**
 * Optimistic check-in for one habit and day: flips instantly, reverts if the server rejects.
 * A day done through linked activity (a study or sport session) shows a link icon and cannot be
 * unticked here: removing the session is what undoes it.
 */
export function HabitToggle({
  habitId,
  day,
  color,
  label,
  size = "md",
}: {
  habitId: string;
  day: HabitDay;
  color: string;
  label: string;
  size?: "sm" | "md";
}) {
  const t = useTranslations("habits");
  const [manual, setManual] = useOptimistic(day.manual);
  const [, start] = useTransition();
  const autoOnly = day.auto !== null && !manual;
  const done = manual || day.auto !== null;
  const autoText = day.auto ? t("autoFrom", { source: day.auto.labels.join(", "), minutes: day.auto.minutes }) : null;
  const title = autoOnly ? `${autoText}. ${t("autoUndoHint")}` : autoText ? `${label} · ${autoText}` : label;

  return (
    <button
      type="button"
      aria-pressed={done}
      aria-disabled={autoOnly || undefined}
      aria-label={title}
      title={title}
      onClick={() => {
        if (autoOnly) return;
        start(async () => {
          setManual(!manual);
          const state = await toggleHabit(habitId, day.date);
          if (state.status === "error") toast.error(state.message);
        });
      }}
      className={cn(
        "grid place-items-center rounded-lg border transition-colors",
        size === "md" ? "size-10" : "size-7",
        done ? "border-transparent text-white" : "bg-background text-muted-foreground hover:bg-secondary",
        autoOnly && "cursor-default",
      )}
      style={done ? { background: color } : undefined}
    >
      {autoOnly ? <Link2 className={size === "md" ? "size-5" : "size-3.5"} /> : <Check className={size === "md" ? "size-5" : "size-3.5"} />}
    </button>
  );
}
