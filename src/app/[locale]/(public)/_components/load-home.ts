import "server-only";
import { toIsoDate } from "@/core/dates";
import { getPublicContainer } from "@/infrastructure/container";
import { createLogger } from "@/infrastructure/logger";
import type { BlogPostSummary } from "@/modules/blog/domain/blog";
import { studyEffort, type StudyEffort } from "@/modules/learning/domain/learning";
import type { PublicPortfolio } from "@/modules/profile/domain/profile";
import type { ContentLocale } from "@/modules/translation/domain/translation";
import { defaultFocusAreas, defaultInterestAreas, defaultTimeline } from "@/modules/profile/application/sample-content";

const log = createLogger("home");
/** Weeks of study time shown in the public Learning section. */
const EFFORT_WEEKS = 8;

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
  effort: StudyEffort;
  posts: BlogPostSummary[];
}

/** Loads public data; never throws, so the portfolio renders even when the backend is down. */
export async function loadHome(locale: ContentLocale): Promise<HomeData> {
  const container = getPublicContainer();
  let portfolio = emptyPortfolio;
  let minutes: { loggedOn: string; minutes: number }[] = [];
  let posts: BlogPostSummary[] = [];

  if (container) {
    const results = await Promise.allSettled([
      container.portfolio.get(locale),
      container.studyMinutes(EFFORT_WEEKS * 7),
      container.blog.listPublished({ locale, limit: 3 }),
    ]);
    const [p, m, b] = results;
    if (p.status === "fulfilled") portfolio = p.value;
    if (m.status === "fulfilled") minutes = m.value;
    if (b.status === "fulfilled") posts = b.value;
    for (const r of results) if (r.status === "rejected") log.error("public data failed", { error: r.reason });
    // At runtime, a failed portfolio load must not be cached for the whole ISR window (1 h) as the
    // default content: throwing makes Next.js keep serving the last good page and retry next time.
    // During `next build` (possibly without a reachable backend) the defaults are still used.
    if (p.status === "rejected" && process.env.NEXT_PHASE !== "phase-production-build") throw p.reason;
  }

  const effort = studyEffort(minutes, toIsoDate(new Date(), "Asia/Ho_Chi_Minh"), EFFORT_WEEKS);

  return {
    portfolio: {
      ...portfolio,
      interestAreas: portfolio.interestAreas.length ? portfolio.interestAreas : defaultInterestAreas(locale),
      focusAreas: portfolio.focusAreas.length ? portfolio.focusAreas : defaultFocusAreas(locale),
      timelineEvents: portfolio.timelineEvents.length ? portfolio.timelineEvents : defaultTimeline(locale),
    },
    effort,
    posts,
  };
}
