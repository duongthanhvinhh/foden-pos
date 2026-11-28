import { routing } from "@/i18n/routing";
import { setRequestLocale } from "next-intl/server";
import { siteUrl } from "@/infrastructure/env";
import { loadHome } from "./_components/load-home";
import { About, AreasOfInterest, Contact, CurrentFocus, Hero, Journey, LatestPosts, StudyEffortSection } from "./_components/sections";

export const revalidate = 3600;

// Prerender each locale (ISR). Declared per public page, not on the shared [locale]
// layout, so private dashboard routes stay plain dynamic routes.
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}


export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { portfolio, effort, posts } = await loadHome(locale === "vi" ? "vi" : "en");
  const p = portfolio.profile;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: p?.fullName || undefined,
    jobTitle: p?.headline || "Software Engineer",
    url: siteUrl(),
    image: p?.avatarUrl ?? undefined,
    sameAs: portfolio.socialLinks.filter((s) => s.platform !== "email").map((s) => s.url),
    alumniOf: portfolio.educations.map((e) => ({ "@type": "CollegeOrUniversity", name: e.institution })),
    knowsLanguage: portfolio.languages.map((l) => l.name),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Hero portfolio={portfolio} />
      <About portfolio={portfolio} />
      <AreasOfInterest areas={portfolio.interestAreas} />
      <CurrentFocus areas={portfolio.focusAreas} links={portfolio.focusLinks} />
      <Journey events={portfolio.timelineEvents} />
      {effort.weeks.some((w) => w.minutes > 0) ? <StudyEffortSection effort={effort} /> : null}
      <LatestPosts posts={posts} />
      <Contact portfolio={portfolio} />
    </>
  );
}
