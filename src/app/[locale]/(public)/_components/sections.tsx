import { ArrowRight, Download, Mail, MapPin } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cn, formatMinutes } from "@/core/utils";
import { FacebookIcon, GithubIcon, LinkedinIcon, XIcon, YoutubeIcon } from "@/components/ui/brand-icons";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { HeroBackground, Reveal } from "@/components/shared/motion";
import { Link } from "@/i18n/navigation";
import type { BlogPostSummary } from "@/modules/blog/domain/blog";
import { ContactForm } from "@/modules/contact/presentation/contact-form";
import { AvatarViewer } from "./avatar-viewer";
import type { StudyEffort } from "@/modules/learning/domain/learning";
import { ageOn, focusView, type PublicPortfolio, type SocialLink } from "@/modules/profile/domain/profile";

const DEFAULT_TAGLINE = "An IT guy - only turning on YOLO mode if the situation deserves it.";

function SectionShell({ id, title, subtitle, children }: { id: string; title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 border-t py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal>
          <h2 id={`${id}-title`} className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {title}
          </h2>
          {subtitle ? <p className="mt-3 max-w-2xl text-muted-foreground">{subtitle}</p> : null}
        </Reveal>
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

const socialIcon: Record<SocialLink["platform"], (p: { className?: string }) => ReactNode> = {
  github: GithubIcon,
  linkedin: LinkedinIcon,
  facebook: FacebookIcon,
  x: XIcon,
  youtube: YoutubeIcon,
  email: Mail,
  website: ArrowRight,
  other: ArrowRight,
};

export function SocialLinks({ links }: { links: SocialLink[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {links.map((l) => {
        const Icon = socialIcon[l.platform];
        const href = l.platform === "email" && !l.url.startsWith("mailto:") ? `mailto:${l.url}` : l.url;
        return (
          <li key={l.id}>
            <a
              href={href}
              target={l.platform === "email" ? undefined : "_blank"}
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline", size: "icon" })}
              aria-label={l.label ?? l.platform}
            >
              <Icon className="size-4" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}

export function Hero({ portfolio }: { portfolio: PublicPortfolio }) {
  const t = useTranslations("home");
  const p = portfolio.profile;
  const name = p?.fullName || t("placeholderName");
  // The slogan is a personal signature: always shown in English, whatever the page language.
  const tagline = p?.tagline.trim() || DEFAULT_TAGLINE;
  const words = name.trim().split(/\s+/);
  const initials = (words.length > 1 ? `${words[0]?.[0] ?? ""}${words.at(-1)?.[0] ?? ""}` : (words[0] ?? "").slice(0, 2)).toUpperCase();

  return (
    <section className="relative isolate overflow-hidden">
      <HeroBackground />
      <div className="mx-auto flex max-w-6xl flex-col items-center px-4 pt-20 pb-24 text-center sm:px-6 sm:pt-28 sm:pb-32">
        <Reveal>
          {p?.avatarUrl ? (
            <AvatarViewer src={p.avatarUrl} fullSrc={p.avatarOriginalUrl ?? p.avatarUrl} name={name} />
          ) : (
            <div className="grid size-28 place-items-center rounded-full border-4 border-background bg-primary-strong text-3xl font-semibold text-primary-foreground shadow-lg ring-1 ring-border">
              {initials}
            </div>
          )}
        </Reveal>
        <Reveal delay={0.05}>
          <p className="mt-8 text-sm font-medium text-primary-strong">{t("greeting")}</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight text-balance sm:text-6xl">{name}</h1>
          <p className="mt-3 text-lg text-muted-foreground">{p?.headline || "Software Engineer"}</p>
        </Reveal>
        <Reveal delay={0.1}>
          <p className="mx-auto mt-6 max-w-xl text-lg text-balance italic">“{tagline}”</p>
        </Reveal>
        <Reveal delay={0.15} className="mt-8 flex flex-col items-center gap-4 sm:flex-row">
          {p?.cvUrl ? (
            <a href={p.cvUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "lg" })}>
              <Download /> {t("downloadCv")}
            </a>
          ) : null}
          <SocialLinks links={portfolio.socialLinks} />
        </Reveal>
      </div>
    </section>
  );
}

export function About({ portfolio }: { portfolio: PublicPortfolio }) {
  const t = useTranslations("home");
  const p = portfolio.profile;
  const age = ageOn(p?.birthDate ?? null);
  return (
    <SectionShell id="about" title={t("aboutTitle")}>
      <div className="grid gap-10 lg:grid-cols-5">
        <Reveal className="space-y-6 lg:col-span-3">
          {p ? <p className="text-lg leading-8 whitespace-pre-line">{p.bio}</p> : null}
          <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
            {age !== null ? <Badge variant="secondary">{t("age", { age })}</Badge> : null}
            {p?.location ? (
              <Badge variant="secondary">
                <MapPin className="size-3" /> {p.location}
              </Badge>
            ) : null}
          </div>
          {p && p.careerSummary ? (
            <div>
              <h3 className="text-sm font-semibold">{t("career")}</h3>
              <p className="mt-2 leading-7 text-muted-foreground whitespace-pre-line">{p.careerSummary}</p>
            </div>
          ) : null}
          <div>
            <h3 className="text-sm font-semibold">{t("interests")}</h3>
            <p className="mt-2 text-muted-foreground">{t("interestsList")}</p>
          </div>
        </Reveal>
        <Reveal delay={0.1} className="space-y-6 lg:col-span-2">
          <Card className="p-5">
            <h3 className="text-sm font-semibold">{t("education")}</h3>
            <ul className="mt-4 space-y-4">
              {portfolio.educations.map((e) => (
                <li key={e.id}>
                  <p className="font-medium">{e.degree}{e.field ? ` · ${e.field}` : ""}</p>
                  <p className="text-sm text-muted-foreground">{e.institution}</p>
                  <p className="text-xs text-muted-foreground">
                    {e.startYear ?? ""}–{e.endYear ?? ""} {e.status === "in_progress" ? <Badge className="ml-1">{t("inProgress")}</Badge> : null}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-5">
            <h3 className="text-sm font-semibold">{t("languages")}</h3>
            <ul className="mt-4 space-y-3">
              {portfolio.languages.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium">{l.name}</span>
                  <span className="text-muted-foreground">
                    {[l.certificate && l.score ? `${l.certificate} ${l.score}` : l.level, l.target ? `→ ${l.target}` : null].filter(Boolean).join(" ")}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </Reveal>
      </div>
    </SectionShell>
  );
}

export function AreasOfInterest({ areas }: { areas: PublicPortfolio["interestAreas"] }) {
  const t = useTranslations("home");
  return (
    <SectionShell id="interests" title={t("areasTitle")} subtitle={t("areasSubtitle")}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {areas.map((a, i) => (
          <Reveal key={a.id} delay={i * 0.04}>
            <Card className="group h-full p-6 transition-colors hover:border-primary/50">
              <div className="grid size-11 place-items-center rounded-xl bg-accent text-2xl" aria-hidden>
                {a.icon}
              </div>
              <h3 className="mt-5 font-semibold">{a.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{a.description}</p>
              {a.progress !== null ? <Progress value={a.progress} className="mt-5" label={a.title} /> : null}
            </Card>
          </Reveal>
        ))}
      </div>
    </SectionShell>
  );
}

export function CurrentFocus({ areas, links }: { areas: PublicPortfolio["focusAreas"]; links: PublicPortfolio["focusLinks"] }) {
  const t = useTranslations("home");
  const format = useFormatter();
  return (
    <SectionShell id="focus" title={t("focusTitle")} subtitle={t("focusSubtitle")}>
      <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
        {areas.map((a) => {
          const v = focusView(a, links[a.id]);
          return (
            <Reveal key={a.id}>
              {v.kind === "target" ? (
                <>
                  <div className="flex items-baseline justify-between gap-4 text-sm">
                    <span className="font-medium">{a.title}</span>
                    {/* The real numbers ("6.5 → 7.5"); the bar is just their picture. */}
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {v.from || v.to
                        ? [v.from, v.to].filter(Boolean).join(" → ")
                        : v.due
                          ? t("focusDue", { progress: v.progress, date: format.dateTime(new Date(v.due), { month: "2-digit", year: "numeric", timeZone: "UTC" }) })
                          : `${v.progress}%`}
                    </span>
                  </div>
                  <Progress value={v.progress} className="mt-2" label={`${a.title}: ${v.progress}%`} />
                </>
              ) : (
                <>
                  <div className="flex items-baseline justify-between gap-4 text-sm">
                    <span className="font-medium">{a.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{t("focusOngoing")}</span>
                  </div>
                  {/* No percentage for open-ended work: where it stands now and the next milestone. */}
                  <ol className="mt-2 flex flex-col text-sm">
                    <li className="relative flex gap-3 pb-2">
                      <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-primary" aria-hidden />
                      {v.next ? <span className="absolute top-4 left-[4.5px] h-[calc(100%-0.5rem)] w-px bg-border" aria-hidden /> : null}
                      <span>
                        <span className="text-muted-foreground">{t("focusNow")}: </span>
                        {v.now}
                      </span>
                    </li>
                    {v.next ? (
                      <li className="flex gap-3">
                        <span className="mt-1.5 size-2.5 shrink-0 rounded-full border-2 border-primary bg-background" aria-hidden />
                        <span>
                          <span className="text-muted-foreground">{t("focusNext")}: </span>
                          {v.next}
                        </span>
                      </li>
                    ) : null}
                  </ol>
                </>
              )}
              {a.description ? <p className="mt-2 text-sm text-muted-foreground">{a.description}</p> : null}
            </Reveal>
          );
        })}
      </div>
    </SectionShell>
  );
}

export function Journey({ events }: { events: PublicPortfolio["timelineEvents"] }) {
  const t = useTranslations("home");
  return (
    <SectionShell id="journey" title={t("journeyTitle")}>
      <ol className="relative ml-3 border-l">
        {events.map((e) => (
          <li key={e.id} className="mb-10 ml-8 last:mb-0">
            <span className="absolute -left-4 grid size-8 place-items-center rounded-full border bg-background text-sm" aria-hidden>
              {e.icon ?? "•"}
            </span>
            <Reveal>
              <time className="font-mono text-sm text-primary-strong">{e.year}</time>
              <h3 className="mt-1 font-semibold">{e.title}</h3>
              {e.description ? <p className="mt-1 text-sm text-muted-foreground">{e.description}</p> : null}
            </Reveal>
          </li>
        ))}
      </ol>
    </SectionShell>
  );
}

/**
 * Effort only: how much and how regularly the owner studies (daily totals from the private tracker).
 * Progress toward each goal is shown once, in Current Focus.
 */
export function StudyEffortSection({ effort }: { effort: StudyEffort }) {
  const t = useTranslations("home");
  const format = useFormatter();
  const max = Math.max(1, ...effort.weeks.map((w) => w.minutes));
  const weekLabel = (start: string) => format.dateTime(new Date(`${start}T00:00:00Z`), { day: "2-digit", month: "2-digit", timeZone: "UTC" });
  const stats = [
    { label: t("effortLast28"), value: formatMinutes(effort.last28Days) },
    { label: t("effortWeeklyAverage"), value: formatMinutes(effort.weeklyAverage) },
    { label: t("effortActiveDays"), value: t("effortActiveDaysValue", { days: effort.activeDays28 }) },
    { label: t("effortStreak"), value: t("effortStreakValue", { count: effort.streak }) },
  ];
  const lastIndex = effort.weeks.length - 1;

  return (
    <SectionShell id="learning" title={t("learningTitle")} subtitle={t("learningSubtitle")}>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-5">
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">{s.value}</p>
          </Card>
        ))}
      </div>
      <Card className="mt-4 p-5">
        <p className="text-sm font-medium">{t("weeklyStudy")}</p>
        <ul className="mt-10 flex h-40 items-end gap-2 border-b border-border sm:gap-3" aria-label={t("weeklyStudy")}>
          {effort.weeks.map((w, i) => {
            const current = i === lastIndex;
            const text = `${weekLabel(w.start)}: ${formatMinutes(w.minutes)}${current ? ` (${t("effortThisWeek")})` : ""}`;
            return (
              <li key={w.start} className="group relative flex h-full flex-1 items-end justify-center" tabIndex={0} aria-label={text}>
                <span
                  className={cn(
                    "pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-sm group-hover:block group-focus-visible:block",
                    // Keep the tooltip inside the card: edge bars anchor it inwards.
                    i < 2 ? "left-0" : i > lastIndex - 2 ? "right-0" : "left-1/2 -translate-x-1/2",
                  )}
                  aria-hidden
                >
                  {text}
                </span>
                <span
                  className={cn("w-full max-w-10 rounded-t-[4px] transition-opacity group-hover:opacity-80", current ? "bg-primary/45" : "bg-primary")}
                  style={{ height: w.minutes > 0 ? `${Math.max(3, (w.minutes / max) * 100)}%` : "0" }}
                  aria-hidden
                />
              </li>
            );
          })}
        </ul>
        <div className="mt-2 flex gap-2 sm:gap-3" aria-hidden>
          {effort.weeks.map((w) => (
            <span key={w.start} className="flex-1 text-center text-[10px] text-muted-foreground tabular-nums">
              {weekLabel(w.start)}
            </span>
          ))}
        </div>
      </Card>
    </SectionShell>
  );
}

export function LatestPosts({ posts }: { posts: BlogPostSummary[] }) {
  const t = useTranslations("home");
  const tb = useTranslations("blog");
  const format = useFormatter();
  return (
    <SectionShell id="latest-posts" title={t("latestPostsTitle")}>
      {posts.length === 0 ? (
        <p className="text-muted-foreground">{t("latestPostsEmpty")}</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {posts.map((post) => (
            <Link key={post.id} href={`/blog/${post.slug}`} className="group">
              <Card className="h-full p-6 transition-colors group-hover:border-primary/50">
                <p className="text-xs text-muted-foreground">
                  {post.publishedAt ? format.dateTime(new Date(post.publishedAt), { dateStyle: "medium" }) : null} · {tb("readingTime", { minutes: post.readingTime })}
                </p>
                <h3 className="mt-3 font-semibold group-hover:text-primary-strong">{post.title}</h3>
                {post.excerpt ? <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{post.excerpt}</p> : null}
              </Card>
            </Link>
          ))}
        </div>
      )}
      <Link href="/blog" className={buttonVariants({ variant: "link", className: "mt-6 px-0" })}>
        {t("allPosts")} <ArrowRight />
      </Link>
    </SectionShell>
  );
}

export function Contact({ portfolio }: { portfolio: PublicPortfolio }) {
  const t = useTranslations("home");
  const p = portfolio.profile;
  return (
    <SectionShell id="contact" title={t("contactTitle")} subtitle={t("contactSubtitle")}>
      <div className="grid gap-10 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2">
          {p?.email ? (
            <a href={`mailto:${p.email}`} className="flex items-center gap-2 text-sm hover:text-primary-strong">
              <Mail className="size-4" /> {p.email}
            </a>
          ) : null}
          {p?.location ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <MapPin className="size-4" /> {p.location}
            </p>
          ) : null}
          <SocialLinks links={portfolio.socialLinks} />
        </div>
        <Card className="relative p-6 lg:col-span-3">
          <ContactForm />
        </Card>
      </div>
    </SectionShell>
  );
}
