"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("common");
  useEffect(() => {
    console.error(JSON.stringify({ level: "error", scope: "error-boundary", message: error.message, digest: error.digest }));
  }, [error]);
  return (
    <div className="grid min-h-[50dvh] place-items-center px-4 text-center">
      <div>
        <h2 className="text-xl font-semibold">{t("errorTitle")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("errorBody")}</p>
        {error.digest ? <p className="mt-1 font-mono text-xs text-muted-foreground">{t("errorRef", { ref: error.digest })}</p> : null}
        <Button className="mt-6" onClick={reset}>
          {t("retry")}
        </Button>
      </div>
    </div>
  );
}
