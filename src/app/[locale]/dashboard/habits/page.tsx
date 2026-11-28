import { Flame, Link2, Pencil, Plus, Trash2 } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ConfirmButton } from "@/components/shared/action-button";
import { Field, FieldGrid } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { Heatmap } from "@/components/shared/heatmap";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { addDays, dailySeries } from "@/core/dates";
import { getAppContainer } from "@/infrastructure/container";
import { habitLinkValue, type Habit } from "@/modules/habits/domain/habit";
import { deleteHabit, saveHabit } from "@/modules/habits/presentation/actions";
import { HabitToggle } from "@/modules/habits/presentation/habit-toggle";

export default async function HabitsPage() {
  const t = await getTranslations("habits");
  const c = await getTranslations("common");
  const format = await getFormatter();
  const { habits, learning, sports } = await getAppContainer();
  const [{ summaries, logs, today }, tracks, sportList] = await Promise.all([habits.overview(182), learning.listTracks(), sports.listSports()]);
  // "Linked to" choices: logging one of these checks the habit off for that day.
  const linkOptions = [
    { value: "none", label: t("linkNone") },
    ...tracks.map((tr) => ({ value: `learning_track:${tr.id}`, label: t("linkStudy", { name: tr.name }) })),
    { value: "sport:", label: t("linkAnySport") },
    ...sportList.map((sp) => ({ value: `sport:${sp.id}`, label: t("linkSport", { name: sp.name }) })),
  ];
  const linkLabel = (h: Habit) => linkOptions.find((o) => o.value === habitLinkValue(h))?.label;
  const heat = dailySeries(logs, (l) => l.loggedOn, () => 1, addDays(today, -181), today);

  const form = (h?: Habit) => (
    <FieldGrid>
      <Field name="name" label={t("name")} defaultValue={h?.name} required />
      <Field name="icon" label={t("icon")} defaultValue={h?.icon ?? "✅"} required />
      <Field name="color" label={t("color")} type="color" defaultValue={h?.color ?? "#22c55e"} />
      <Field name="targetPerWeek" label={t("targetPerWeek")} type="number" min={1} max={7} defaultValue={h?.targetPerWeek ?? 7} />
      <Field name="sortOrder" label={c("sortOrder")} type="number" defaultValue={h?.sortOrder ?? 0} />
      <Field name="link" label={t("link")} type="select" options={linkOptions} defaultValue={h ? habitLinkValue(h) : "none"} hint={t("linkHint")} className="sm:col-span-2" />
      <Field name="archived" label={t("archived")} type="checkbox" defaultValue={h?.archived ?? false} />
    </FieldGrid>
  );

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        actions={
          <FormDialog title={t("new")} action={saveHabit} trigger={<Button><Plus /> {t("new")}</Button>}>
            {form()}
          </FormDialog>
        }
      />
      {summaries.length === 0 ? (
        <EmptyState title={t("empty")} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {summaries.map((s) => (
            <Card key={s.habit.id} className="flex flex-col gap-4 p-5">
              <div className="flex items-center gap-3">
                <span className="text-2xl" aria-hidden>{s.habit.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{s.habit.name}</p>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Flame className="size-3.5 text-warning" /> {t("streak", { count: s.current })} · {t("longest", { count: s.longest })}
                  </p>
                  {s.habit.linkType !== "none" && linkLabel(s.habit) ? (
                    <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                      <Link2 className="size-3.5 shrink-0" /> {t("linkedTo", { source: linkLabel(s.habit) ?? "" })}
                    </p>
                  ) : null}
                </div>
                <HabitToggle habitId={s.habit.id} day={s.today} color={s.habit.color} label={`${t("checkIn")}: ${s.habit.name}`} />
              </div>
              <div className="flex justify-between gap-1">
                {s.last7.map((d) => (
                  <div key={d.date} className="flex flex-col items-center gap-1">
                    <span className="text-[10px] text-muted-foreground">{format.dateTime(new Date(d.date), { weekday: "narrow", timeZone: "UTC" })}</span>
                    <HabitToggle size="sm" habitId={s.habit.id} day={d} color={s.habit.color} label={`${s.habit.name} ${d.date}`} />
                  </div>
                ))}
              </div>
              <div>
                <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
                  <span>{t("rate")}</span>
                  <span className="tabular-nums">{s.rate30}% · {t("thisWeek", { done: s.thisWeek, target: s.habit.targetPerWeek })}</span>
                </div>
                <Progress value={s.rate30} label={t("rate")} />
              </div>
              <div className="flex justify-end gap-1">
                <FormDialog title={t("edit")} action={saveHabit} hidden={{ id: s.habit.id }} trigger={<Button size="sm" variant="ghost"><Pencil /> {c("edit")}</Button>}>
                  {form(s.habit)}
                </FormDialog>
                <ConfirmButton size="sm" variant="ghost" action={deleteHabit.bind(null, s.habit.id)}>
                  <Trash2 /> {c("delete")}
                </ConfirmButton>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>{t("checkInsTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Heatmap data={heat} label={t("checkInsLabel")} unit={t("checkInsUnit")} thresholds={[1, 2, 4, 6]} />
        </CardContent>
      </Card>
    </>
  );
}
