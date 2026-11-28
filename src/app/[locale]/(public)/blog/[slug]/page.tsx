import { ArrowLeft, Languages } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import { getPublicContainer } from "@/infrastructure/container";
import { siteUrl } from "@/infrastructure/env";
import { sanitizeRichText } from "@/infrastructure/html/sanitize";

export const revalidate = 3600;

type Locale = "en" | "vi";
const asLocale = (l: string): Locale => (l === "vi" ? "vi" : "en");
/** Every post exists in both languages (original + translation), each at its own URL. */
const postPath = (locale: Locale, slug: string) => `${locale === "en" ? "" : "/vi"}/blog/${slug}`;

const getPost = cache(async (slug: string, locale: Locale) => {
  const container = getPublicContainer();
  if (!container) return null;
  return container.blog.findPublishedBySlug(slug, locale).catch(() => null);
});

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { slug, locale: raw } = await params;
  const locale = asLocale(raw);
  const shown = await getPost(slug, locale);
  if (!shown) return {};
  const { post } = shown;
  const title = post.seoTitle ?? post.title;
  const description = post.seoDescription ?? post.excerpt ?? undefined;
  return {
    title,
    description,
    alternates: {
      canonical: postPath(locale, post.slug),
      languages: { en: postPath("en", post.slug), vi: postPath("vi", post.slug), "x-default": postPath(post.locale, post.slug) },
    },
    openGraph: {
      type: "article",
      title,
      description,
      locale: locale === "vi" ? "vi_VN" : "en_US",
      publishedTime: post.publishedAt ?? undefined,
      tags: post.tags,
      images: post.coverUrl ? [post.coverUrl] : undefined,
    },
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: raw, slug } = await params;
  setRequestLocale(raw);
  const locale = asLocale(raw);
  const shown = await getPost(slug, locale);
  if (!shown) notFound();
  const { post, translatedFrom, machineTranslated } = shown;
  const t = await getTranslations("blog");
  const format = await getFormatter();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt ?? undefined,
    datePublished: post.publishedAt ?? undefined,
    dateModified: post.updatedAt,
    image: post.coverUrl ?? undefined,
    inLanguage: locale,
    keywords: post.tags.join(", "),
    mainEntityOfPage: `${siteUrl()}${postPath(locale, post.slug)}`,
  };

  return (
    <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24" lang={locale}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Link href="/blog" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> {t("back")}
      </Link>
      <header className="mt-8">
        <p className="text-sm text-muted-foreground">
          {post.publishedAt ? t("publishedOn", { date: format.dateTime(new Date(post.publishedAt), { dateStyle: "long" }) }) : null} · {t("readingTime", { minutes: post.readingTime })}
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">{post.title}</h1>
        {translatedFrom ? (
          <p className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border bg-secondary px-3 py-2 text-sm text-muted-foreground">
            <Languages className="size-4 shrink-0" aria-hidden />
            {machineTranslated ? t("autoTranslated", { language: t(`lang_${translatedFrom}`) }) : t("translated", { language: t(`lang_${translatedFrom}`) })}
            <Link href={`/blog/${post.slug}`} locale={translatedFrom} className="font-medium text-primary-strong underline-offset-4 hover:underline">
              {t("readOriginal")}
            </Link>
          </p>
        ) : null}
        {post.tags.length ? (
          <div className="mt-5 flex flex-wrap gap-1.5">
            {post.tags.map((tg) => (
              <Link key={tg} href={{ pathname: "/blog", query: { tag: tg } }}>
                <Badge variant="secondary">#{tg}</Badge>
              </Link>
            ))}
          </div>
        ) : null}
      </header>
      {post.coverUrl ? (
        <Image src={post.coverUrl} alt="" width={1200} height={630} className="mt-10 aspect-[1200/630] w-full rounded-xl border object-cover" priority />
      ) : null}
      {/* Content is sanitised on write (original and translations) and again on render. */}
      <div className="prose-pos mt-10" dangerouslySetInnerHTML={{ __html: sanitizeRichText(post.contentHtml) }} />
    </article>
  );
}
