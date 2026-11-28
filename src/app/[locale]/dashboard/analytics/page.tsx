import { Gauge } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { AreaTrend, BarTrend, RankedBars } from "@/components/shared/charts";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PersistentTabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { addDays } from "@/core/dates";
import { getAppContainer } from "@/infrastructure/container";
import { insightKinds } from "@/modules/ai/domain/ai";
import { InsightCard } from "@/modules/ai/presentation/insight-card";
import { productivityWeights } from "@/modules/analytics/domain/analytics";
import { blogStats } from "@/modules/blog/domain/blog";

const short = (iso: string) => iso.slice(5).replace("-", "/");

export default async function AnalyticsPage() {
  const t = await getTranslations("analytics");
  const cal = await getTranslations("calendar");
  const c = await getTranslations("common");
  const container = await getAppContainer();
  const { snapshot, learning, sports, habits, goals, calendar, blog, insights, clock, aiConfigured, prefs } = container;
  const today = clock.today();
  const [snap, learn, sport, habit, goal, events, posts, ...latest] = await Promise.all([
    snapshot.build(),
    learning.dashboard(),
    sports.overview(),
    habits.overview(30),
    goals.overview(),
    calendar.listRange(`${addDays(today, -30)}T00:00:00Z`, `${today}T23:59:59Z`),
    blog.list(),
    ...insightKinds.map((k) => insights.latest(k)),
  ]);
  const p = snap.productivity;
  const calMix = Object.entries(
    events.reduce<Record<string, number>>((acc, e) => ((acc[e.category] = (acc[e.category] ?? 0) + 1), acc), {}),
  ).sort((a, b) => b[1] - a[1]);
  const bs = blogStats(posts);

  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} />
      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">{t("score")}</p>
            <Gauge className="size-4 text-primary" />
          </div>
          <p className="mt-2 text-5xl font-semibold tracking-tight tabular-nums">{p.score}</p>
          <p className="mt-1 text-xs text-muted-foreground capitalize">{p.grade.replace("-", " ")}</p>
        </Card>
        <Card className="p-5 lg:col-span-2">
          <p className="mb-4 text-xs font-medium text-muted-foreground">{t("breakdown")}</p>
          <RankedBars
            data={(Object.keys(productivityWeights) as (keyof typeof productivityWeights)[]).map((k) => ({ label: `${t(k)} / ${productivityWeights[k]}`, value: p.breakdown[k] }))}
            max={30}
          />
        </Card>
      </div>

      <PersistentTabs storageKey="analytics" defaultValue="weekly" className="mb-6">
        <TabsList>
          {insightKinds.map((k) => (
            <TabsTrigger key={k} value={k}>{t(k)}</TabsTrigger>
          ))}
        </TabsList>
        {insightKinds.map((k, i) => (
          <TabsContent key={k} value={k}>
            <InsightCard kind={k} insight={latest[i] ?? null} title={`${t("insights")} · ${t(k)}`} aiConfigured={aiConfigured} />
          </TabsContent>
        ))}
      </PersistentTabs>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{t("learningHours")}</CardTitle></CardHeader>
          <CardContent>
            <AreaTrend title={t("learningHours")} unit={c("hours")} color="var(--chart-1)" data={learn.weekly.map((w) => ({ label: short(w.bucket), value: Math.round((w.value / 60) * 10) / 10 }))} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("sportsTrend")}</CardTitle></CardHeader>
          <CardContent>
            <BarTrend title={t("sportsTrend")} unit={c("minutes")} color="var(--chart-3)" data={sport.stats.weeklyTrend.slice(-12).map((w) => ({ label: short(w.bucket), value: w.value }))} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("habitStreaks")}</CardTitle></CardHeader>
          <CardContent>
            <RankedBars unit={c("days")} data={habit.summaries.map((s) => ({ label: `${s.habit.icon} ${s.habit.name}`, value: s.current }))} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("goalProgress")}</CardTitle></CardHeader>
          <CardContent>
            <RankedBars unit="%" max={100} color="var(--chart-2)" data={goal.goals.filter((g) => g.status === "active").slice(0, 8).map((g) => ({ label: g.title, value: g.progress }))} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("calendarMix")}</CardTitle></CardHeader>
          <CardContent>
            <RankedBars color="var(--chart-4)" data={calMix.map(([k, v]) => ({ label: cal(k as "work"), value: v }))} />
          </CardContent>
        </Card>
        <div className="grid grid-cols-2 gap-4">
          <StatCard label={`${t("readingStats")} · ${c("thisMonth")}`} value={`${snap.reading.completedThisMonth}/${prefs.monthlyReadingGoal}`} hint={t("pagesCount", { count: snap.reading.pagesRead })} />
          <StatCard label={`${t("readingStats")} · ${c("thisYear")}`} value={snap.reading.completedThisYear} />
          <StatCard label={`${t("blogStats")} · ${t("published")}`} value={bs.published} hint={t("draftsCount", { count: bs.drafts })} />
          <StatCard label={`${t("blogStats")} · ${t("views")}`} value={bs.views} />
        </div>
      </div>
    </>
  );
}
