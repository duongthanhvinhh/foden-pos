import { routing } from "@/i18n/routing";
import type { Metadata } from "next";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { getPublicContainer } from "@/infrastructure/container";
import type { BlogPostSummary } from "@/modules/blog/domain/blog";

export const revalidate = 3600;

// Prerender each locale (ISR). Declared per public page, not on the shared [locale]
// layout, so private dashboard routes stay plain dynamic routes.
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}


export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "blog" });
  return { title: t("title"), description: t("subtitle"), alternates: { canonical: locale === "en" ? "/blog" : `/${locale}/blog`, languages: { en: "/blog", vi: "/vi/blog" } } };
}

export default async function BlogIndex({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ tag?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { tag } = await searchParams;
  const t = await getTranslations("blog");
  const format = await getFormatter();
  const container = getPublicContainer();
  let posts: BlogPostSummary[] = [];
  if (container) {
    posts = await container.blog.listPublished({ locale, tag }).catch(() => []);
    if (posts.length === 0 && !tag) posts = await container.blog.listPublished({}).catch(() => []);
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
      <h1 className="text-4xl font-semibold tracking-tight">{t("title")}</h1>
      <p className="mt-3 text-muted-foreground">{t("subtitle")}</p>
      {tag ? <Badge className="mt-4">#{tag}</Badge> : null}
      <div className="mt-10 flex flex-col gap-4">
        {posts.length === 0 ? <p className="text-muted-foreground">{t("empty")}</p> : null}
        {posts.map((post) => (
          <Link key={post.id} href={`/blog/${post.slug}`} className="group">
            <Card className="p-6 transition-colors group-hover:border-primary/50">
              <p className="text-xs text-muted-foreground">
                {post.publishedAt ? format.dateTime(new Date(post.publishedAt), { dateStyle: "long" }) : null} · {t("readingTime", { minutes: post.readingTime })}
              </p>
              <h2 className="mt-2 text-xl font-semibold group-hover:text-primary-strong">{post.title}</h2>
              {post.excerpt ? <p className="mt-2 text-muted-foreground">{post.excerpt}</p> : null}
              {post.tags.length ? (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {post.tags.map((tg) => (
                    <Badge key={tg} variant="secondary">#{tg}</Badge>
                  ))}
                </div>
              ) : null}
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
