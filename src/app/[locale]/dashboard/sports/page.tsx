import { Activity, CalendarRange, Clock, Pencil, Plus, Trash2, Trophy } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ConfirmButton } from "@/components/shared/action-button";
import { BarTrend } from "@/components/shared/charts";
import { Field, FieldGrid } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMinutes } from "@/core/utils";
import { getAppContainer } from "@/infrastructure/container";
import { metricDataTypes, pace, type Sport } from "@/modules/sports/domain/sport";
import { deleteMetric, deleteSession, deleteSport, saveMetric, saveSession, saveSport } from "@/modules/sports/presentation/actions";
import { SessionFormFields, type SportOption } from "@/modules/sports/presentation/session-form";

export default async function SportsPage() {
  const t = await getTranslations("sports");
  const c = await getTranslations("common");
  const format = await getFormatter();
  const { sports } = await getAppContainer();
  const o = await sports.overview();
  const options: SportOption[] = o.sports.map((s) => ({ id: s.sport.id, name: s.sport.name, icon: s.sport.icon, metrics: s.metrics }));
  const sportById = new Map(o.sports.map((s) => [s.sport.id, s]));

  const sportForm = (s?: Sport) => (
    <FieldGrid cols={3}>
      <Field name="name" label={c("title")} defaultValue={s?.name} required />
      <Field name="icon" label={t("icon")} defaultValue={s?.icon ?? "🏅"} required />
      <Field name="color" label={t("color")} type="color" defaultValue={s?.color ?? "#22c55e"} />
    </FieldGrid>
  );

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        actions={
          <>
            <FormDialog title={t("newSport")} action={saveSport} trigger={<Button variant="outline"><Plus /> {t("newSport")}</Button>}>
              {sportForm()}
            </FormDialog>
            <FormDialog title={t("logSession")} action={saveSession} wide trigger={<Button disabled={options.length === 0}><Plus /> {t("logSession")}</Button>}>
              <SessionFormFields sports={options} today={o.today} />
            </FormDialog>
          </>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("totalSessions")} value={o.stats.totalSessions} icon={Activity} />
        <StatCard label={t("totalHours")} value={Math.round(o.stats.totalMinutes / 6) / 10} icon={Clock} />
        <StatCard label={t("weekly")} value={o.stats.weekSessions} hint={formatMinutes(o.stats.weekMinutes)} icon={CalendarRange} />
        <StatCard label={t("favorite")} value={o.favoriteSport ? `${o.favoriteSport.icon} ${o.favoriteSport.name}` : "—"} hint={`${t("monthly")}: ${o.stats.monthSessions}`} icon={Trophy} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t("trend")}</CardTitle>
          </CardHeader>
          <CardContent>
            <BarTrend title={t("trend")} unit={c("minutes")} color="var(--chart-3)" data={o.stats.weeklyTrend.slice(-12).map((w) => ({ label: w.bucket.slice(5).replace("-", "/"), value: w.value }))} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("recent")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col divide-y">
            {o.sessions.length === 0 ? <EmptyState title={t("empty")} /> : null}
            {o.sessions.slice(0, 8).map((s) => {
              const sp = sportById.get(s.sportId);
              const distance = typeof s.metrics.distance === "number" ? s.metrics.distance : null;
              return (
                <div key={s.id} className="flex items-center gap-2 py-2 text-sm">
                  <span aria-hidden>{sp?.sport.icon}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{sp?.sport.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {format.dateTime(new Date(s.sessionDate), { dateStyle: "medium" })} · {formatMinutes(s.durationMinutes)}
                      {distance ? ` · ${distance} km · ${t("pace", { pace: pace(distance, s.durationMinutes) ?? "—" })}` : ""}
                    </p>
                  </div>
                  <FormDialog title={t("logSession")} action={saveSession} hidden={{ id: s.id }} wide trigger={<Button size="icon" variant="ghost" className="size-7" aria-label={c("edit")}><Pencil /></Button>}>
                    <SessionFormFields sports={options} today={o.today} initial={s} />
                  </FormDialog>
                  <ConfirmButton size="icon" variant="ghost" className="size-7" aria-label={c("delete")} action={deleteSession.bind(null, s.id)}>
                    <Trash2 />
                  </ConfirmButton>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {o.sports.map(({ sport, metrics, totals, sessions, minutes }) => (
          <Card key={sport.id} className="flex flex-col gap-3 p-5">
            <div className="flex items-center gap-2">
              <span className="text-2xl" aria-hidden>{sport.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{sport.name}</p>
                <p className="text-xs text-muted-foreground">{sessions} · {formatMinutes(minutes)}</p>
              </div>
              <FormDialog title={t("editSport")} action={saveSport} hidden={{ id: sport.id }} trigger={<Button size="icon" variant="ghost" aria-label={c("edit")}><Pencil /></Button>}>
                {sportForm(sport)}
              </FormDialog>
              <ConfirmButton size="icon" variant="ghost" aria-label={c("delete")} action={deleteSport.bind(null, sport.id)}>
                <Trash2 />
              </ConfirmButton>
            </div>
            {totals.length ? (
              <dl className="grid grid-cols-3 gap-2 text-center">
                {totals.map((m) => (
                  <div key={m.key} className="rounded-lg bg-secondary p-2">
                    <dt className="truncate text-[11px] text-muted-foreground">{m.label}</dt>
                    <dd className="text-sm font-semibold tabular-nums">{Math.round(m.total * 10) / 10}{m.unit ? <span className="text-xs font-normal text-muted-foreground"> {m.unit}</span> : null}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            <div className="flex flex-wrap items-center gap-1.5 border-t pt-3">
              {metrics.map((m) => (
                <Badge key={m.id} variant="secondary" className="gap-1.5">
                  {m.label}
                  <ConfirmButton size="icon" variant="ghost" className="size-4 p-0" aria-label={`${c("delete")} ${m.label}`} action={deleteMetric.bind(null, m.id)}>
                    <Trash2 className="size-3" />
                  </ConfirmButton>
                </Badge>
              ))}
              <FormDialog title={t("addMetric")} action={saveMetric} hidden={{ sportId: sport.id }} trigger={<Button size="sm" variant="ghost" className="h-6 text-xs"><Plus /> {t("addMetric")}</Button>}>
                <FieldGrid>
                  <Field name="key" label={t("metricKey")} hint={t("metricKeyHint")} required />
                  <Field name="label" label={t("metricLabel")} required />
                  <Field name="unit" label={t("unit")} />
                  <Field name="dataType" label={t("dataType")} type="select" options={metricDataTypes.map((d) => ({ value: d, label: t(`dataType_${d}`) }))} />
                </FieldGrid>
              </FormDialog>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
