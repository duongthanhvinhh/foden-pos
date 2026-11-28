"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FormDialog } from "@/components/shared/form-dialog";
import { Button } from "@/components/ui/button";
import { saveEvent } from "./actions";
import { EventFormFields } from "./event-form";

export function NewEventButton() {
  const t = useTranslations("calendar");
  const [draft] = useState(() => {
    const start = new Date();
    start.setMinutes(0, 0, 0);
    start.setHours(start.getHours() + 1);
    return { startAt: start.toISOString(), endAt: new Date(start.getTime() + 3600_000).toISOString() };
  });
  return (
    <FormDialog title={t("new")} action={saveEvent} wide trigger={<Button><Plus /> {t("new")}</Button>}>
      <EventFormFields draft={draft} />
    </FormDialog>
  );
}
