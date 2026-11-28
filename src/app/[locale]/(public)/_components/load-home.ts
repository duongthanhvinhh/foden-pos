import "server-only";
import { addDays, dateRange, startOfWeek, toIsoDate } from "@/core/dates";
import { getPublicContainer } from "@/infrastructure/container";
import { createLogger } from "@/infrastructure/logger";
import type { BlogPostSummary } from "@/modules/blog/domain/blog";
import type { LearningTrack } from "@/modules/learning/domain/learning";
import type { PublicPortfolio } from "@/modules/profile/domain/profile";
import type { ContentLocale } from "@/modules/translation/domain/translation";
import { defaultFocusAreas, defaultInterestAreas, defaultTimeline } from "@/modules/profile/application/sample-content";

const log = createLogger("home");

const emptyPortfolio: PublicPortfolio = {
  profile: null,
  educations: [],
  languages: [],
  certificates: [],
  achievements: [],
  socialLinks: [],
  timelineEvents: [],
  interestAreas: [],
  focusAreas: [],
  focusLinks: {},
};

export interface HomeData {
  portfolio: PublicPortfolio;
  tracks: LearningTrack[];
  weekly: { label: string; minutes: number }[];
  posts: BlogPostSummary[];
}

/** Loads public data; never throws, so the portfolio renders even when the backend is down. */
export async function loadHome(locale: ContentLocale): Promise<HomeData> {
  const container = getPublicContainer();
  let portfolio = emptyPortfolio;
  let tracks: LearningTrack[] = [];
  let minutes: { loggedOn: string; minutes: number }[] = [];
  let posts: BlogPostSummary[] = [];

  if (container) {
    const results = await Promise.allSettled([
      container.portfolio.get(locale),
      container.learningTracks(locale),
      container.studyMinutes(28),
      container.blog.listPublished({ locale, limit: 3 }),
    ]);
    const [p, t, m, b] = results;
    if (p.status === "fulfilled") portfolio = p.value;
    if (t.status === "fulfilled") tracks = t.value;
    if (m.status === "fulfilled") minutes = m.value;
    if (b.status === "fulfilled") posts = b.value;
    for (const r of results) if (r.status === "rejected") log.error("public data failed", { error: r.reason });
    // At runtime, a failed portfolio load must not be cached for the whole ISR window (1 h) as the
    // default content: throwing makes Next.js keep serving the last good page and retry next time.
    // During `next build` (possibly without a reachable backend) the defaults are still used.
    if (p.status === "rejected" && process.env.NEXT_PHASE !== "phase-production-build") throw p.reason;
  }

  const today = toIsoDate(new Date(), "Asia/Ho_Chi_Minh");
  const weeks = [3, 2, 1, 0].map((n) => startOfWeek(addDays(today, -7 * n)));
  const weekly = weeks.map((start) => {
    const days = new Set(dateRange(start, addDays(start, 6)));
    return { label: start.slice(5).replace("-", "/"), minutes: minutes.filter((x) => days.has(x.loggedOn)).reduce((s, x) => s + x.minutes, 0) };
  });

  return {
    portfolio: {
      ...portfolio,
      interestAreas: portfolio.interestAreas.length ? portfolio.interestAreas : defaultInterestAreas(locale),
      focusAreas: portfolio.focusAreas.length ? portfolio.focusAreas : defaultFocusAreas(locale),
      timelineEvents: portfolio.timelineEvents.length ? portfolio.timelineEvents : defaultTimeline(locale),
    },
    tracks,
    weekly,
    posts,
  };
}
