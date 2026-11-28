"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Field, FieldGrid } from "@/components/shared/field";
import type { MetricValue, SportMetric } from "../domain/sport";

export interface SportOption {
  id: string;
  name: string;
  icon: string;
  metrics: Pick<SportMetric, "key" | "label" | "unit" | "dataType">[];
}

/** Metric inputs are generated from the selected sport's definitions (`metric.<key>`). */
export function SessionFormFields({
  sports,
  today,
  initial,
}: {
  sports: SportOption[];
  today: string;
  initial?: { sportId: string; sessionDate: string; durationMinutes: number; location: string | null; notes: string | null; metrics: Record<string, MetricValue> };
}) {
  const t = useTranslations("sports");
  const c = useTranslations("common");
  const [sportId, setSportId] = useState(initial?.sportId ?? sports[0]?.id ?? "");
  const sport = sports.find((s) => s.id === sportId);

  return (
    <div className="flex flex-col gap-4">
      <FieldGrid>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sportId" className="text-sm font-medium">{t("sport")}</label>
          <select id="sportId" name="sportId" value={sportId} onChange={(e) => setSportId(e.target.value)} className="h-10 rounded-lg border border-input bg-background px-3 text-sm">
            {sports.map((s) => (
              <option key={s.id} value={s.id}>
                {s.icon} {s.name}
              </option>
            ))}
          </select>
        </div>
        <Field name="sessionDate" label={c("date")} type="date" defaultValue={initial?.sessionDate ?? today} required />
        <Field name="durationMinutes" label={t("duration")} type="number" min={1} max={1440} defaultValue={initial?.durationMinutes ?? 60} required />
        <Field name="location" label={t("location")} defaultValue={initial?.location} />
      </FieldGrid>
      {sport && sport.metrics.length > 0 ? (
        <fieldset className="rounded-lg border p-4">
          <legend className="px-1 text-xs font-semibold text-muted-foreground">{t("metrics")}</legend>
          <FieldGrid cols={3}>
            {sport.metrics.map((m) => (
              <Field
                key={`${sport.id}-${m.key}`}
                name={`metric.${m.key}`}
                label={m.unit ? `${m.label} (${m.unit})` : m.label}
                type={m.dataType === "number" ? "number" : m.dataType === "boolean" ? "checkbox" : "text"}
                step="any"
                min={m.dataType === "number" ? 0 : undefined}
                defaultValue={initial?.sportId === sport.id ? (initial.metrics[m.key] ?? null) : null}
              />
            ))}
          </FieldGrid>
        </fieldset>
      ) : null}
      <Field name="notes" label={c("notes")} type="textarea" defaultValue={initial?.notes} />
    </div>
  );
}
