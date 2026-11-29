"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";
import { Field, FieldGrid } from "@/components/shared/field";
import { useFieldErrors } from "@/components/shared/form-dialog";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/core/utils";
import { editScopes, eventCategories, repeatOptionOf, repeatOptions, type EditScope, type repeatEnds, type RepeatOption } from "../domain/event";
import type { Recurrence } from "../domain/recurrence";

/** "2026-01-02T09:30" in the browser's timezone. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const toIso = (local: string) => (local && !Number.isNaN(Date.parse(local)) ? new Date(local).toISOString() : "");
/** 0 = Monday … 6 = Sunday, from a datetime-local value. */
const weekdayOfLocal = (local: string) => (new Date(local).getDay() + 6) % 7;

export interface EventDraft {
  title?: string;
  description?: string | null;
  category?: string;
  priority?: string;
  startAt: string;
  endAt: string;
  allDay?: boolean;
  recurrence?: Recurrence | null;
}

/**
 * datetime-local has no timezone; we convert in the browser and submit ISO-8601
 * through hidden inputs so the server never guesses the user's offset.
 * `repeating`: editing one occurrence of a repeating event, so the user picks how far the change reaches.
 */
export function EventFormFields({ draft, repeating = false }: { draft: EventDraft; repeating?: boolean }) {
  const t = useTranslations("calendar");
  const c = useTranslations("common");
  const [start, setStart] = useState(toLocalInput(draft.startAt));
  const [end, setEnd] = useState(toLocalInput(draft.endAt));
  const [scope, setScope] = useState<EditScope>("this");

  return (
    <FieldGrid>
      {repeating ? <ScopePicker value={scope} onChange={setScope} /> : null}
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
      {/* A change to "this event" only cannot change the repeat rule. */}
      {repeating && scope === "this" ? <RepeatHidden rule={draft.recurrence ?? null} /> : <RepeatFields rule={draft.recurrence ?? null} startWeekday={weekdayOfLocal(start)} />}
      <Field name="category" label={c("category")} type="select" defaultValue={draft.category ?? "personal"} options={eventCategories.map((v) => ({ value: v, label: t(v) }))} />
      <Field name="priority" label={c("priority")} type="select" defaultValue={draft.priority ?? "medium"} options={(["low", "medium", "high"] as const).map((v) => ({ value: v, label: c(v) }))} />
      <Field name="allDay" label={t("allDay")} type="checkbox" defaultValue={draft.allDay ?? false} />
      <Field name="description" label={c("description")} type="textarea" defaultValue={draft.description} className="sm:col-span-2" />
    </FieldGrid>
  );
}

/** This event / This and following / All events. Submitted as `scope`. */
export function ScopePicker({ value, onChange, name = "scope", showHint = true }: { value: EditScope; onChange: (scope: EditScope) => void; name?: string; showHint?: boolean }) {
  const t = useTranslations("calendar");
  return (
    <fieldset className="flex flex-col gap-2 rounded-lg border p-3 sm:col-span-2">
      <legend className="px-1 text-sm font-medium">{t("applyTo")}</legend>
      {editScopes.map((s) => (
        <label key={s} className="flex items-center gap-2 text-sm">
          <input type="radio" name={name} value={s} checked={value === s} onChange={() => onChange(s)} className="accent-primary" />
          {t(`scope_${s}`)}
        </label>
      ))}
      {showHint && value === "all" ? <p className="text-xs text-muted-foreground">{t("scopeHint")}</p> : null}
    </fieldset>
  );
}

/** Keeps the series' rule as-is when only one occurrence changes (the server ignores it then). */
function RepeatHidden({ rule }: { rule: Recurrence | null }) {
  return <input type="hidden" name="repeat" value={repeatOptionOf(rule)} />;
}

function RepeatFields({ rule, startWeekday }: { rule: Recurrence | null; startWeekday: number }) {
  const t = useTranslations("calendar");
  const locale = useLocale();
  const errors = useFieldErrors();
  const id = useId();
  const [repeat, setRepeat] = useState<RepeatOption>(repeatOptionOf(rule));
  const [interval, setEvery] = useState(String(rule?.interval ?? 1));
  const [days, setDays] = useState<number[] | null>(rule?.byWeekday ?? null);
  const [ends, setEnds] = useState<(typeof repeatEnds)[number]>(rule?.until ? "until" : rule?.count ? "count" : "never");
  const weekdays = days ?? [startWeekday];
  // Mon 2024-01-01 … Sun 2024-01-07, short names in the UI language.
  const dayNames = useMemo(() => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale, { weekday: "narrow", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i)))), [locale]);
  const dayLong = useMemo(() => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i)))), [locale]);
  const toggle = (d: number) => setDays(weekdays.includes(d) ? (weekdays.length > 1 ? weekdays.filter((x) => x !== d) : weekdays) : [...weekdays, d].sort((a, b) => a - b));
  const unitFreq = repeat === "weekdays" || repeat === "none" ? null : repeat;

  return (
    <div className="flex flex-col gap-3 sm:col-span-2">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-repeat`}>{t("repeat")}</Label>
        <Select id={`${id}-repeat`} name="repeat" value={repeat} onChange={(e) => setRepeat(e.target.value as RepeatOption)}>
          {repeatOptions.map((o) => (
            <option key={o} value={o}>
              {t(`repeat_${o}`)}
            </option>
          ))}
        </Select>
      </div>

      {repeat !== "none" ? (
        <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-3">
          {unitFreq ? (
            <div className="flex items-center gap-2 text-sm">
              <Label htmlFor={`${id}-interval`}>{t("every")}</Label>
              <Input id={`${id}-interval`} name="interval" type="number" min={1} max={99} value={interval} onChange={(e) => setEvery(e.target.value)} className="h-9 w-20" />
              <span>{t(`unit_${unitFreq}`, { count: Number(interval) || 1 })}</span>
            </div>
          ) : null}

          {repeat === "weekly" ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="mr-1">{t("onDays")}</span>
              {dayNames.map((name, d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={weekdays.includes(d)}
                  aria-label={dayLong[d]}
                  onClick={() => toggle(d)}
                  className={cn("grid size-8 place-items-center rounded-full border text-xs font-medium transition-colors", weekdays.includes(d) ? "border-primary bg-primary text-primary-foreground" : "hover:bg-secondary")}
                >
                  {name}
                </button>
              ))}
              <input type="hidden" name="weekdays" value={weekdays.join(",")} />
            </div>
          ) : null}

          <fieldset className="flex flex-col gap-2 text-sm">
            <legend className="mb-1 font-medium">{t("ends")}</legend>
            <label className="flex items-center gap-2">
              <input type="radio" name="ends" value="never" checked={ends === "never"} onChange={() => setEnds("never")} className="accent-primary" />
              {t("ends_never")}
            </label>
            <label className="flex flex-wrap items-center gap-2">
              <input type="radio" name="ends" value="until" checked={ends === "until"} onChange={() => setEnds("until")} className="accent-primary" />
              {t("ends_until")}
              <Input name="until" type="date" defaultValue={rule?.until} disabled={ends !== "until"} aria-label={t("ends_until")} aria-invalid={errors.until ? true : undefined} className="h-9 w-44" />
            </label>
            <label className="flex flex-wrap items-center gap-2">
              <input type="radio" name="ends" value="count" checked={ends === "count"} onChange={() => setEnds("count")} className="accent-primary" />
              {t("ends_count")}
              <Input name="count" type="number" min={1} max={999} defaultValue={rule?.count ?? 10} disabled={ends !== "count"} aria-label={t("ends_count")} aria-invalid={errors.count ? true : undefined} className="h-9 w-20" />
              {t("occurrences")}
            </label>
            {errors.until || errors.count ? <p className="text-xs text-destructive">{(errors.until ?? errors.count)!.join(", ")}</p> : null}
          </fieldset>
        </div>
      ) : null}
    </div>
  );
}
