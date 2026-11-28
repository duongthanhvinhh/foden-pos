"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import type { ActionState } from "@/core/action-state";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getPathname, useRouter } from "@/i18n/navigation";
import { useCommitWatchdog } from "./use-commit-watchdog";

type BoundAction = () => Promise<ActionState>;

function report(state: ActionState) {
  if (state.status === "error") toast.error(state.message);
  else if (state.status === "success" && state.message) toast.success(state.message);
}

/** Runs a bound Server Action (e.g. `completeGoal.bind(null, id)`) with pending state and toasts. */
export function ActionButton({ action, children, ...props }: { action: BoundAction; children: ReactNode } & Omit<ButtonProps, "onClick">) {
  const [pending, start] = useTransition();
  const arm = useCommitWatchdog(pending);
  return (
    <Button
      {...props}
      disabled={pending || props.disabled}
      onClick={() =>
        start(async () => {
          const state = await action();
          report(state);
          if (state.status === "success") arm(); // toast already shown above
        })
      }
    >
      {children}
    </Button>
  );
}

/** Destructive action behind a confirmation dialog. */
export function ConfirmButton({
  action,
  children,
  title,
  description,
  redirectTo,
  ...props
}: {
  action: BoundAction;
  children: ReactNode;
  title?: string;
  description?: string;
  /** Navigate here after a successful delete (e.g. when the current page shows the deleted item). */
  redirectTo?: string;
} & Omit<ButtonProps, "onClick">) {
  const t = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const arm = useCommitWatchdog(pending);
  return (
    <>
      <Button {...props} onClick={() => setOpen(true)}>
        {children}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{title ?? t("confirmTitle")}</DialogTitle>
            <DialogDescription>{description ?? t("confirmDelete")}</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 p-5">
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const state = await action();
                  report(state);
                  if (state.status === "success") {
                    setOpen(false);
                    if (redirectTo) {
                      router.replace(redirectTo);
                      // If the soft navigation never commits, load the target page directly.
                      arm(undefined, getPathname({ href: redirectTo, locale }));
                    } else arm();
                  }
                })
              }
            >
              {pending ? t("deleting") : t("delete")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
