import { CalendarCheck, Clock, Pencil, Plus, Timer, Trash2, TrendingUp } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ConfirmButton } from "@/components/shared/action-button";
import { BarTrend, RankedBars } from "@/components/shared/charts";
import { Field, FieldGrid } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { Heatmap } from "@/components/shared/heatmap";
import { EmptyState, PageHeader, Section } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatMinutes, percent } from "@/core/utils";
import { getAppContainer } from "@/infrastructure/container";
import { subjectStatuses, trackKinds, type LearningSubject, type LearningTrack } from "@/modules/learning/domain/learning";
import { translatableFields } from "@/modules/translation/domain/translation";
import { TranslationFields } from "@/modules/translation/presentation/translation-fields";
import { deleteStudyLog, deleteSubject, deleteTrack, logStudy, saveSubject, saveTrack } from "@/modules/learning/presentation/actions";

export default async function LearningPage() {
  const t = await getTranslations("learning");
  const c = await getTranslations("common");
  const format = await getFormatter();
  const { learning, prefs, translations } = await getAppContainer();
  const dash = await learning.dashboard();
  const levelViews = await translations.views(
    "learning_track",
    dash.tracks.map(({ track }) => track),
    translatableFields.learning_track,
    (track) => track.contentLocale,
  );
  const trackOptions = dash.tracks.map(({ track }) => ({ value: track.id, label: track.name }));
  const statusLabel = { planned: t("planned"), in_progress: t("inProgress"), completed: t("completed") } as const;

  const trackForm = (tr?: LearningTrack) => (
    <FieldGrid>
      <Field name="name" label={c("title")} defaultValue={tr?.name} required />
      <Field name="kind" label={t("kind")} type="select" defaultValue={tr?.kind ?? "custom"} options={trackKinds.map((k) => ({ value: k, label: t(`kind_${k}`) }))} />
      <Field name="currentLevel" label={t("currentLevel")} defaultValue={tr?.currentLevel} />
      <Field name="targetLevel" label={t("targetLevel")} defaultValue={tr?.targetLevel} />
      <Field name="baselineScore" label={t("baselineScore")} type="number" step="any" defaultValue={tr?.baselineScore} />
      <Field name="currentScore" label={t("currentScore")} type="number" step="any" defaultValue={tr?.currentScore} />
      <Field name="targetScore" label={t("targetScore")} type="number" step="any" defaultValue={tr?.targetScore} />
      <Field name="progress" label={`${c("progress")} (%)`} type="number" min={0} max={100} defaultValue={tr?.progress ?? 0} hint={t("progressHint")} />
      <Field name="targetDate" label={t("targetDate")} type="date" defaultValue={tr?.targetDate} />
      <Field name="isPublic" label={c("public")} type="checkbox" defaultValue={tr?.isPublic ?? true} />
      <TranslationFields
        fields={[
          { name: "currentLevel", label: t("currentLevel") },
          { name: "targetLevel", label: t("targetLevel") },
        ]}
        contentLocale={tr?.contentLocale}
        views={tr ? levelViews[tr.id] : undefined}
        aiEnabled={translations.enabled}
      />
    </FieldGrid>
  );

  const subjectForm = (trackId: string, s?: LearningSubject) => (
    <FieldGrid>
      <input type="hidden" name="trackId" value={trackId} />
      <Field name="name" label={c("title")} defaultValue={s?.name} required className="sm:col-span-2" />
      <Field name="credits" label={t("credits")} type="number" step="any" defaultValue={s?.credits ?? 3} required />
      <Field name="grade" label={t("grade")} type="number" step="any" min={0} max={10} defaultValue={s?.grade} />
      <Field name="status" label={c("status")} type="select" defaultValue={s?.status ?? "planned"} options={subjectStatuses.map((v) => ({ value: v, label: statusLabel[v] }))} />
      <Field name="semester" label={t("semester")} defaultValue={s?.semester} />
    </FieldGrid>
  );

  const logButton = (
    <FormDialog title={t("logStudy")} action={logStudy} trigger={<Button disabled={trackOptions.length === 0}><Plus /> {t("logStudy")}</Button>}>
      <FieldGrid>
        <Field name="trackId" label={t("track")} type="select" options={trackOptions} required />
        <Field name="loggedOn" label={c("date")} type="date" defaultValue={dash.today} required />
        <Field name="minutes" label={t("minutes")} type="number" min={1} max={1440} defaultValue={30} required />
        <Field name="activity" label={t("activity")} placeholder={t("activityPlaceholder")} />
      </FieldGrid>
      <Field name="notes" label={c("notes")} type="textarea" />
    </FormDialog>
  );

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        actions={
          <>
            <FormDialog title={t("newTrack")} action={saveTrack} wide trigger={<Button variant="outline"><Plus /> {t("newTrack")}</Button>}>
              {trackForm()}
            </FormDialog>
            {logButton}
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("today")} value={formatMinutes(dash.totals.today)} icon={Timer} />
        <StatCard label={t("week")} value={formatMinutes(dash.totals.week)} hint={t("weekGoalHint", { percent: percent(dash.totals.week, prefs.weeklyStudyGoalMinutes), goal: formatMinutes(prefs.weeklyStudyGoalMinutes) })} icon={Clock} />
        <StatCard label={t("month")} value={formatMinutes(dash.totals.month)} icon={CalendarCheck} />
        <StatCard label={t("average")} value={formatMinutes(dash.totals.dailyAverage30)} hint={`${dash.totals.activeDays30}/30 ${c("days")}`} icon={TrendingUp} />
      </div>

      {dash.tracks.length === 0 ? (
        <EmptyState title={t("noTracks")} />
      ) : (
        <div className="mb-8 grid gap-4 lg:grid-cols-3">
          {dash.tracks.map(({ track, subjects, computedProgress, gpa, completion, totals }) => (
            <Card key={track.id} className="flex flex-col">
              <CardHeader className="flex-row items-start justify-between gap-2">
                <div>
                  <CardTitle>{track.name}</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {track.currentLevel ?? "—"} → {track.targetLevel ?? "—"}
                    {track.targetDate ? ` · ${format.dateTime(new Date(track.targetDate), { dateStyle: "medium" })}` : ""}
                  </p>
                </div>
                <div className="flex">
                  <FormDialog title={t("editTrack")} action={saveTrack} hidden={{ id: track.id }} wide trigger={<Button size="icon" variant="ghost" aria-label={c("edit")}><Pencil /></Button>}>
                    {trackForm(track)}
                  </FormDialog>
                  <ConfirmButton size="icon" variant="ghost" aria-label={c("delete")} action={deleteTrack.bind(null, track.id)}>
                    <Trash2 />
                  </ConfirmButton>
                </div>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4">
                <div>
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="text-muted-foreground">{c("progress")}</span>
                    <span className="tabular-nums">{computedProgress}%</span>
                  </div>
                  <Progress value={computedProgress} label={track.name} />
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("week")}: <span className="text-foreground tabular-nums">{formatMinutes(totals.week)}</span> · {t("month")}: <span className="text-foreground tabular-nums">{formatMinutes(totals.month)}</span>
                </p>
                {track.kind === "masters" ? (
                  <div className="flex flex-col gap-3 border-t pt-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold">{t("subjects")}</p>
                      <FormDialog title={t("addSubject")} action={saveSubject} trigger={<Button size="sm" variant="ghost"><Plus /> {t("addSubject")}</Button>}>
                        {subjectForm(track.id)}
                      </FormDialog>
                    </div>
                    <div className="flex gap-4 text-xs">
                      <span>
                        {t("gpa")}: <strong className="tabular-nums">{gpa.gpa10 ?? "—"}</strong>/10 ({gpa.gpa4 ?? "—"}/4)
                      </span>
                      <span>
                        {t("completion")}: <strong className="tabular-nums">{completion}%</strong>
                      </span>
                    </div>
                    <ul className="divide-y text-sm">
                      {subjects.map((s) => (
                        <li key={s.id} className="flex items-center gap-2 py-1.5">
                          <span className="min-w-0 flex-1 truncate">{s.name}</span>
                          <Badge variant={s.status === "completed" ? "default" : "secondary"}>{statusLabel[s.status]}</Badge>
                          <span className="w-10 text-right text-xs tabular-nums">{s.grade ?? "—"}</span>
                          <FormDialog title={t("subjects")} action={saveSubject} hidden={{ id: s.id }} trigger={<Button size="icon" variant="ghost" className="size-7" aria-label={c("edit")}><Pencil /></Button>}>
                            {subjectForm(track.id, s)}
                          </FormDialog>
                          <ConfirmButton size="icon" variant="ghost" className="size-7" aria-label={c("delete")} action={deleteSubject.bind(null, s.id)}>
                            <Trash2 />
                          </ConfirmButton>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>{t("heatmap")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Heatmap data={dash.heatmap} label={t("heatmap")} unit={c("minutes")} />
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t("trend")}</CardTitle>
          </CardHeader>
          <CardContent>
            <BarTrend title={t("trend")} unit={c("minutes")} data={dash.weekly.map((w) => ({ label: w.bucket.slice(5).replace("-", "/"), value: w.value }))} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("byTrack")}</CardTitle>
          </CardHeader>
          <CardContent>
            <RankedBars unit={c("minutes")} data={dash.byTrackThisMonth.map((b) => ({ label: b.name, value: b.minutes }))} />
          </CardContent>
        </Card>
      </div>

      <div className="mt-8" />
      <Section title={t("recent")}>
        <Card className="mt-1 divide-y">
          {dash.recentLogs.length === 0 ? <p className="p-4 text-sm text-muted-foreground">—</p> : null}
          {dash.recentLogs.map((l) => (
            <div key={l.id} className="flex items-center gap-3 p-3 text-sm">
              <span className="w-24 shrink-0 text-xs text-muted-foreground">{format.dateTime(new Date(l.loggedOn), { dateStyle: "medium" })}</span>
              <span className="min-w-0 flex-1 truncate">
                <strong className="font-medium">{dash.tracks.find((x) => x.track.id === l.trackId)?.track.name}</strong>
                {l.activity ? ` · ${l.activity}` : ""}
              </span>
              <span className="tabular-nums">{formatMinutes(l.minutes)}</span>
              <ConfirmButton size="icon" variant="ghost" className="size-7" aria-label={c("delete")} action={deleteStudyLog.bind(null, l.id)}>
                <Trash2 />
              </ConfirmButton>
            </div>
          ))}
        </Card>
      </Section>
    </>
  );
}
