"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Field, FieldGrid } from "@/components/shared/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { eventCategories } from "../domain/event";

/** "2026-01-02T09:30" in the browser's timezone. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const toIso = (local: string) => (local && !Number.isNaN(Date.parse(local)) ? new Date(local).toISOString() : "");

export interface EventDraft {
  title?: string;
  description?: string | null;
  category?: string;
  priority?: string;
  startAt: string;
  endAt: string;
  allDay?: boolean;
}

/**
 * datetime-local has no timezone; we convert in the browser and submit ISO-8601
 * through hidden inputs so the server never guesses the user's offset.
 */
export function EventFormFields({ draft }: { draft: EventDraft }) {
  const t = useTranslations("calendar");
  const c = useTranslations("common");
  const [start, setStart] = useState(toLocalInput(draft.startAt));
  const [end, setEnd] = useState(toLocalInput(draft.endAt));
  return (
    <FieldGrid>
      <Field name="title" label={c("title")} defaultValue={draft.title} required className="sm:col-span-2" />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ev-start">{t("start")}</Label>
        <Input id="ev-start" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} required />
        <input type="hidden" name="startAt" value={toIso(start)} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ev-end">{t("end")}</Label>
        <Input id="ev-end" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} required />
        <input type="hidden" name="endAt" value={toIso(end)} />
      </div>
      <Field name="category" label={c("category")} type="select" defaultValue={draft.category ?? "personal"} options={eventCategories.map((v) => ({ value: v, label: t(v) }))} />
      <Field name="priority" label={c("priority")} type="select" defaultValue={draft.priority ?? "medium"} options={(["low", "medium", "high"] as const).map((v) => ({ value: v, label: c(v) }))} />
      <Field name="allDay" label={t("allDay")} type="checkbox" defaultValue={draft.allDay ?? false} />
      <Field name="description" label={c("description")} type="textarea" defaultValue={draft.description} className="sm:col-span-2" />
    </FieldGrid>
  );
}
