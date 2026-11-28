"use client";

import { Languages, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { translateAllPublicContent } from "./actions";

export function TranslateAllButton({ aiEnabled }: { aiEnabled: boolean }) {
  const t = useTranslations("translation");
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      disabled={!aiEnabled || pending}
      onClick={() =>
        start(async () => {
          const state = await translateAllPublicContent();
          if (state.status === "error") return void toast.error(state.message);
          if (state.status !== "success" || !state.data) return;
          const { translated, failed } = state.data;
          if (failed) toast.warning(t("translateAllFailed"));
          if (translated > 0) toast.success(t("translateAllDone", { count: translated }));
          else if (!failed) toast.success(t("translateAllNothing"));
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" /> : <Languages />}
      {pending ? t("translateAllRunning") : t("translateAll")}
    </Button>
  );
}
