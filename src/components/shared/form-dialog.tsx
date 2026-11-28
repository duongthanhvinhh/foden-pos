"use client";

import { useTranslations } from "next-intl";
import { createContext, startTransition, useActionState, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { idleState, type ActionState } from "@/core/action-state";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useCommitWatchdog } from "./use-commit-watchdog";

// Any ActionState<T> producer; the payload type is irrelevant to the form UI.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type FormAction = (prev: ActionState<any>, formData: FormData) => Promise<ActionState<any>>;

const FieldErrorsContext = createContext<Record<string, string[]>>({});
export const useFieldErrors = () => useContext(FieldErrorsContext);

interface FormBodyProps {
  action: FormAction;
  children: ReactNode;
  submitLabel?: string;
  onSuccess?: (state: ActionState) => void;
  className?: string;
  hidden?: Record<string, string | undefined | null>;
  /** Client-side (translated) success toast; defaults to "Saved." */
  successMessage?: string | null;
}

/** Form bound to a Server Action via useActionState; exposes field errors to <Field>. */
export function ActionForm({ action, children, submitLabel, onSuccess, className, hidden, successMessage }: FormBodyProps) {
  const t = useTranslations("common");
  const [pendingFlag, setPendingFlag] = useState(false);
  const arm = useCommitWatchdog(pendingFlag);
  const message = successMessage === null ? undefined : (successMessage ?? t("saved"));
  // Arm the commit watchdog as soon as the server reports success.
  const guardedAction = useCallback(
    async (prev: ActionState<unknown>, formData: FormData) => {
      const result = await action(prev, formData);
      if (result.status === "success") arm(message);
      return result;
    },
    [action, arm, message],
  );
  const [state, formAction, pending] = useActionState(guardedAction, idleState as ActionState<unknown>);
  useEffect(() => setPendingFlag(pending), [pending]);

  useEffect(() => {
    if (state.status === "success") {
      if (successMessage !== null) toast.success(successMessage ?? t("saved"));
      onSuccess?.(state);
    } else if (state.status === "error") {
      toast.error(state.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const fieldErrors = state.status === "error" ? (state.fieldErrors ?? {}) : {};

  return (
    <FieldErrorsContext.Provider value={fieldErrors}>
      <form
        // onSubmit instead of `action={formAction}`: React 19 resets uncontrolled inputs after every
        // form action, which wiped everything the user typed when validation failed.
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          startTransition(() => formAction(formData));
        }}
        className={className ?? "flex flex-col gap-4"}
        noValidate
      >
        {Object.entries(hidden ?? {}).map(([k, v]) => (v != null ? <input key={k} type="hidden" name={k} value={v} /> : null))}
        {children}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="submit" disabled={pending}>
            {pending ? t("saving") : (submitLabel ?? t("save"))}
          </Button>
        </div>
      </form>
    </FieldErrorsContext.Provider>
  );
}

interface FormDialogProps extends Omit<FormBodyProps, "onSuccess"> {
  title: string;
  description?: string;
  trigger: ReactNode;
  wide?: boolean;
}

export function FormDialog({ title, description, trigger, wide, ...form }: FormDialogProps) {
  const [open, setOpen] = useState(false);
  const [version, setVersion] = useState(0);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setVersion((v) => v + 1); // fresh form state every time it opens
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className={wide ? "max-w-3xl" : undefined}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <div className="overflow-y-auto p-5">
          <ActionForm key={version} {...form} onSuccess={() => setOpen(false)} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
