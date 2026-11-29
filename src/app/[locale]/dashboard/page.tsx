import { Activity, BookOpen, Clock, Gauge, Target } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { EmptyState, Section } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatMinutes, percent } from "@/core/utils";
import { Link } from "@/i18n/navigation";
import { getAppContainer } from "@/infrastructure/container";
import { InsightCard } from "@/modules/ai/presentation/insight-card";
import { HabitToggle } from "@/modules/habits/presentation/habit-toggle";

export default async function DashboardHome() {
  const t = await getTranslations("dashboard");
  const cal = await getTranslations("calendar");
  const format = await getFormatter();
  const { snapshot, calendar, habits, goals, profile, insights, clock, aiConfigured } = await getAppContainer();
  const [snap, overview, habitOverview, goalOverview, me, daily] = await Promise.all([
    snapshot.build(),
    calendar.overview(),
    habits.overview(30),
    goals.overview(),
    profile.getProfile().catch(() => null),
    insights.latest("daily"),
  ]);

  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: clock.timeZone }).format(clock.now()));
  const greeting = hour < 12 ? t("greetingMorning") : hour < 18 ? t("greetingAfternoon") : t("greetingEvening");
  const time = (iso: string) => format.dateTime(new Date(iso), { hour: "2-digit", minute: "2-digit", timeZone: clock.timeZone });
  // The full name is stored given-name first ("Foden Duong"), so greet with the first word.
  const firstName = me?.fullName.trim().split(/\s+/)[0] ?? "";

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {greeting}
          {firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {format.dateTime(clock.now(), { dateStyle: "full", timeZone: clock.timeZone })} · {t("overview")}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("productivity")} value={`${snap.productivity.score}`} hint={snap.productivity.grade.replace("-", " ")} icon={Gauge} />
        <StatCard label={t("studyWeek")} value={formatMinutes(snap.study.week)} hint={`${percent(snap.study.week, snap.study.weeklyGoalMinutes)}% · ${t("studyToday")}: ${formatMinutes(snap.study.today)}`} icon={Clock} />
        <StatCard label={t("goalsActive")} value={snap.goals.active} hint={t("goalsBehind", { count: snap.goals.behind })} icon={Target} tone={snap.goals.behind ? "warning" : "default"} />
        <StatCard label={t("sportsWeek")} value={`${snap.sports.weekSessions}/${snap.sports.weeklyGoalSessions}`} hint={formatMinutes(snap.sports.weekMinutes)} icon={Activity} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Section title={t("todayAgenda")}>
          {overview.today.length === 0 ? (
            <EmptyState title={t("noEvents")} />
          ) : (
            <Card className="divide-y">
              {overview.today.map((e) => (
                <div key={e.key} className="flex gap-3 p-3 text-sm">
                  <span className="w-12 shrink-0 font-mono text-xs text-muted-foreground">{e.allDay ? "—" : time(e.startAt)}</span>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{e.title}</p>
                    <p className="text-xs text-muted-foreground">{cal(e.category)}</p>
                  </div>
                </div>
              ))}
            </Card>
          )}
          {overview.tomorrow.length ? (
            <p className="text-xs text-muted-foreground">
              {cal("events")} · {(await getTranslations("common"))("tomorrow")}: {overview.tomorrow.map((e) => e.title).join(", ")}
            </p>
          ) : null}
        </Section>

        <Section title={t("habitsToday")}>
          <Card className="divide-y">
            {habitOverview.summaries.map((s) => (
              <div key={s.habit.id} className="flex items-center gap-3 p-2.5 pl-3">
                <span aria-hidden>{s.habit.icon}</span>
                <span className="min-w-0 flex-1 truncate text-sm">{s.habit.name}</span>
                <span className="text-xs text-muted-foreground tabular-nums">🔥 {s.current}</span>
                <HabitToggle size="sm" habitId={s.habit.id} day={s.today} color={s.habit.color} label={s.habit.name} />
              </div>
            ))}
          </Card>
        </Section>

        <Section title={t("focusGoals")}>
          {goalOverview.behind.length === 0 ? (
            <EmptyState title={t("allOnTrack")} />
          ) : (
            <Card className="divide-y">
              {goalOverview.behind.slice(0, 5).map((g) => (
                <Link key={g.id} href="/dashboard/goals" className="block p-3 hover:bg-secondary/50">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-medium">{g.title}</span>
                    <Badge variant="warning">{g.progress}%</Badge>
                  </div>
                  <Progress value={g.progress} className="mt-2 h-1.5" label={g.title} />
                </Link>
              ))}
            </Card>
          )}
        </Section>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <InsightCard kind="daily" insight={daily} title={t("aiSummary")} aiConfigured={aiConfigured} compact />
        </div>
        <div className="flex flex-col gap-6">
          <Section title={t("upcoming")}>
            <Card className="divide-y">
              {overview.upcoming.slice(0, 5).map((e) => (
                <div key={e.key} className="p-3 text-sm">
                  <p className="truncate font-medium">{e.title}</p>
                  <p className="text-xs text-muted-foreground">{format.dateTime(new Date(e.startAt), { weekday: "short", day: "numeric", month: "short", hour: e.allDay ? undefined : "2-digit", minute: e.allDay ? undefined : "2-digit", timeZone: clock.timeZone })}</p>
                </div>
              ))}
              {overview.upcoming.length === 0 ? <p className="p-3 text-sm text-muted-foreground">{t("noEvents")}</p> : null}
            </Card>
          </Section>
          <Section title={t("readingNow")}>
            <Card className="divide-y">
              {snap.reading.currentlyReading.length === 0 ? <p className="p-3 text-sm text-muted-foreground">—</p> : null}
              {snap.reading.currentlyReading.map((b) => (
                <div key={b.title} className="p-3 text-sm">
                  <p className="flex items-center gap-2 truncate font-medium"><BookOpen className="size-3.5 text-primary" /> {b.title}</p>
                  <Progress value={b.progress} className="mt-2 h-1.5" label={b.title} />
                </div>
              ))}
            </Card>
          </Section>
        </div>
      </div>
    </div>
  );
}
