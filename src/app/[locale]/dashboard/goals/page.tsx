import { Archive, CheckCircle2, Pencil, Plus, RotateCcw, Target, Trash2, TrendingUp, TriangleAlert } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ActionButton, ConfirmButton } from "@/components/shared/action-button";
import { Field, FieldGrid } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Link } from "@/i18n/navigation";
import { getAppContainer } from "@/infrastructure/container";
import { daysRemaining, expectedProgress, goalCategories, isBehindSchedule, isOverdue, type Goal } from "@/modules/goals/domain/goal";
import { completeGoal, deleteGoal, recordGoalProgress, saveGoal, setGoalArchived } from "@/modules/goals/presentation/actions";

const tabs = ["active", "completed", "archived"] as const;

export default async function GoalsPage({ searchParams }: { searchParams: Promise<{ status?: string; horizon?: string }> }) {
  const sp = await searchParams;
  const status = tabs.find((s) => s === sp.status) ?? "active";
  const horizon = sp.horizon === "short" || sp.horizon === "long" ? sp.horizon : undefined;
  const t = await getTranslations("goals");
  const c = await getTranslations("common");
  const { goals, clock } = await getAppContainer();
  const { goals: all, stats } = await goals.overview();
  const today = clock.today();
  const visible = all.filter((g) => g.status === status && (!horizon || g.horizon === horizon));

  const form = (g?: Goal) => (
    <FieldGrid>
      <Field name="title" label={c("title")} defaultValue={g?.title} required className="sm:col-span-2" />
      <Field name="description" label={c("description")} type="textarea" defaultValue={g?.description} className="sm:col-span-2" />
      <Field name="horizon" label={t("horizon")} type="select" defaultValue={g?.horizon ?? "short"} options={[{ value: "short", label: t("short") }, { value: "long", label: t("long") }]} />
      <Field name="category" label={c("category")} type="select" defaultValue={g?.category ?? "personal"} options={goalCategories.map((v) => ({ value: v, label: t(`category_${v}`) }))} />
      <Field name="priority" label={c("priority")} type="select" defaultValue={g?.priority ?? "medium"} options={(["low", "medium", "high"] as const).map((v) => ({ value: v, label: c(v) }))} />
      <Field name="progress" label={`${c("progress")} (%)`} type="number" min={0} max={100} defaultValue={g?.progress ?? 0} />
      <Field name="startDate" label={t("startDate")} type="date" defaultValue={g?.startDate ?? today} required />
      <Field name="targetDate" label={t("targetDate")} type="date" defaultValue={g?.targetDate} />
    </FieldGrid>
  );

  const filterHref = (s: string, h?: string) => ({ pathname: "/dashboard/goals", query: { status: s, ...(h ? { horizon: h } : {}) } });

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        actions={
          <FormDialog title={t("new")} action={saveGoal} wide trigger={<Button><Plus /> {t("new")}</Button>}>
            {form()}
          </FormDialog>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("total")} value={stats.total} icon={Target} />
        <StatCard label={t("active")} value={stats.active} hint={t("averageProgress") + `: ${stats.averageProgress}%`} icon={TrendingUp} />
        <StatCard label={t("behind")} value={stats.behind} icon={TriangleAlert} tone={stats.behind ? "warning" : "default"} />
        <StatCard label={t("completionRate")} value={`${stats.completionRate}%`} hint={`${stats.completed} ${t("completed").toLowerCase()}`} icon={CheckCircle2} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {tabs.map((s) => (
          <Link key={s} href={filterHref(s, horizon)} className={`rounded-lg px-3 py-1.5 text-sm ${s === status ? "bg-secondary font-medium ring-1 ring-border" : "text-muted-foreground hover:text-foreground"}`}>
            {t(s)}
          </Link>
        ))}
        <span className="mx-2 h-4 w-px bg-border" />
        {([undefined, "short", "long"] as const).map((h) => (
          <Link key={h ?? "all"} href={filterHref(status, h)} className={`rounded-lg px-3 py-1.5 text-sm ${h === horizon ? "bg-secondary font-medium ring-1 ring-border" : "text-muted-foreground hover:text-foreground"}`}>
            {h ? t(h) : c("all")}
          </Link>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState title={t("empty")} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visible.map((g) => {
            const expected = expectedProgress(g, today);
            const behind = isBehindSchedule(g, today);
            const remaining = daysRemaining(g, today);
            return (
              <Card key={g.id} className="flex flex-col gap-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold">{g.title}</h3>
                    {g.description ? <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{g.description}</p> : null}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <FormDialog title={t("edit")} action={saveGoal} hidden={{ id: g.id }} wide trigger={<Button size="icon" variant="ghost" aria-label={c("edit")}><Pencil /></Button>}>
                      {form(g)}
                    </FormDialog>
                    <ConfirmButton size="icon" variant="ghost" aria-label={c("delete")} action={deleteGoal.bind(null, g.id)}>
                      <Trash2 />
                    </ConfirmButton>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="secondary">{t(g.horizon)}</Badge>
                  <Badge variant="outline">{t(`category_${g.category}`)}</Badge>
                  <Badge variant={g.priority === "high" ? "destructive" : "secondary"}>{c(g.priority)}</Badge>
                  {g.status === "active" ? behind ? <Badge variant="warning">{isOverdue(g, today) ? t("overdue") : t("behind")}</Badge> : <Badge>{t("onTrack")}</Badge> : null}
                </div>
                <div>
                  <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
                    <span className="tabular-nums">{g.progress}%</span>
                    <span>
                      {expected !== null && g.status === "active" ? t("expected", { value: expected }) : null}
                      {remaining !== null && g.status === "active" && remaining >= 0 ? ` · ${t("daysLeft", { days: remaining })}` : null}
                    </span>
                  </div>
                  <Progress value={g.progress} label={g.title} />
                </div>
                <div className="mt-auto flex flex-wrap gap-2">
                  {g.status === "active" ? (
                    <>
                      <FormDialog title={t("recordProgress")} action={recordGoalProgress} hidden={{ goalId: g.id }} trigger={<Button size="sm" variant="outline"><TrendingUp /> {t("recordProgress")}</Button>}>
                        <Field name="value" label={t("value")} type="number" min={0} max={100} defaultValue={g.progress} required />
                        <Field name="note" label={c("notes")} type="textarea" />
                      </FormDialog>
                      <ActionButton size="sm" variant="outline" action={completeGoal.bind(null, g.id)}>
                        <CheckCircle2 /> {t("complete")}
                      </ActionButton>
                    </>
                  ) : null}
                  {g.status === "archived" ? (
                    <ActionButton size="sm" variant="ghost" action={setGoalArchived.bind(null, g.id, false)}>
                      <RotateCcw /> {t("restore")}
                    </ActionButton>
                  ) : (
                    <ActionButton size="sm" variant="ghost" action={setGoalArchived.bind(null, g.id, true)}>
                      <Archive /> {t("archive")}
                    </ActionButton>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
