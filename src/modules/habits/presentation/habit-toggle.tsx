"use client";

import { Check } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { cn } from "@/core/utils";
import { useCommitWatchdog } from "@/components/shared/use-commit-watchdog";
import { toggleHabit } from "./actions";

/** Optimistic check-in: flips instantly, reverts if the server rejects. */
export function HabitToggle({ habitId, date, done, color, label, size = "md" }: { habitId: string; date: string; done: boolean; color: string; label: string; size?: "sm" | "md" }) {
  const [optimistic, setOptimistic] = useOptimistic(done);
  const [pending, start] = useTransition();
  const arm = useCommitWatchdog(pending);
  return (
    <button
      type="button"
      aria-pressed={optimistic}
      aria-label={label}
      title={label}
      onClick={() =>
        start(async () => {
          setOptimistic(!optimistic);
          const state = await toggleHabit(habitId, date);
          if (state.status === "error") toast.error(state.message);
          else arm();
        })
      }
      className={cn(
        "grid place-items-center rounded-lg border transition-colors",
        size === "md" ? "size-10" : "size-7",
        optimistic ? "border-transparent text-white" : "bg-background text-muted-foreground hover:bg-secondary",
      )}
      style={optimistic ? { background: color } : undefined}
    >
      <Check className={size === "md" ? "size-5" : "size-3.5"} />
    </button>
  );
}
