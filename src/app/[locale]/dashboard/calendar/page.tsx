import { CalendarClock, CalendarDays, Flame } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { EmptyState, PageHeader, Section } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card } from "@/components/ui/card";
import { addDays } from "@/core/dates";
import { formatMinutes } from "@/core/utils";
import { getAppContainer } from "@/infrastructure/container";
import { CalendarClient } from "@/modules/calendar/presentation/calendar-client";
import { NewEventButton } from "@/modules/calendar/presentation/new-event-button";

export default async function CalendarPage() {
  const t = await getTranslations("calendar");
  const d = await getTranslations("dashboard");
  const format = await getFormatter();
  const { calendar, clock } = await getAppContainer();
  const today = clock.today();
  const [events, overview] = await Promise.all([
    calendar.listRange(`${addDays(today, -90)}T00:00:00Z`, `${addDays(today, 180)}T23:59:59Z`),
    calendar.overview(),
  ]);
  const time = (iso: string) => format.dateTime(new Date(iso), { hour: "2-digit", minute: "2-digit", timeZone: clock.timeZone });

  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} actions={<NewEventButton />} />
      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <CalendarClient events={events} />
        <div className="flex flex-col gap-6">
          <Section title={d("todayAgenda")}>
            {overview.today.length === 0 ? (
              <EmptyState title={d("noEvents")} />
            ) : (
              <Card className="divide-y">
                {overview.today.map((e) => (
                  <div key={e.key} className="p-3 text-sm">
                    <p className="font-medium">{e.title}</p>
                    <p className="text-xs text-muted-foreground">{e.allDay ? t("allDay") : `${time(e.startAt)} – ${time(e.endAt)}`} · {t(e.category)}</p>
                  </div>
                ))}
              </Card>
            )}
          </Section>
          <Section title={d("upcoming")}>
            <Card className="divide-y">
              {overview.upcoming.length === 0 ? <p className="p-3 text-sm text-muted-foreground">{d("noEvents")}</p> : null}
              {overview.upcoming.map((e) => (
                <div key={e.key} className="p-3 text-sm">
                  <p className="font-medium">{e.title}</p>
                  <p className="text-xs text-muted-foreground">{format.dateTime(new Date(e.startAt), { dateStyle: "medium", timeStyle: e.allDay ? undefined : "short", timeZone: clock.timeZone })}</p>
                </div>
              ))}
            </Card>
          </Section>
          <Section title={t("stats")}>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-1">
              <StatCard label={t("events")} value={overview.stats.total} icon={CalendarDays} />
              <StatCard label={t("scheduled")} value={formatMinutes(overview.stats.totalMinutes)} icon={CalendarClock} />
              <StatCard label={t("highPriority")} value={overview.stats.highPriority} icon={Flame} />
            </div>
            <Card className="p-3">
              <ul className="space-y-1.5 text-sm">
                {overview.stats.byCategory.map((b) => (
                  <li key={b.category} className="flex justify-between">
                    <span>{t(b.category)}</span>
                    <span className="text-muted-foreground tabular-nums">{b.count} · {formatMinutes(b.minutes)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </Section>
        </div>
      </div>
    </>
  );
}
