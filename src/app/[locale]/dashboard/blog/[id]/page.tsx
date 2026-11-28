import { ArrowLeft, ExternalLink } from "lucide-react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getAppContainer } from "@/infrastructure/container";
import { BlogEditor } from "@/modules/blog/presentation/blog-editor";

const uuid = /^[0-9a-f-]{36}$/i;

export default async function BlogEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id !== "new" && !uuid.test(id)) notFound();
  const t = await getTranslations("blog");
  const locale = await getLocale();
  const { blog, user, translations } = await getAppContainer();
  const [post, categories] = await Promise.all([id === "new" ? null : blog.get(id).catch(() => null), blog.listCategories()]);
  if (id !== "new" && !post) notFound();
  const views = post
    ? (await translations.views("blog", [post], ["title", "excerpt", "contentHtml", "seoTitle", "seoDescription"], (p) => p.locale))[post.id]
    : undefined;

  return (
    <>
      <Link href="/dashboard/blog" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> {t("title")}
      </Link>
      <PageHeader
        title={post ? t("editPost") : t("newPost")}
        actions={
          post?.status === "published" ? (
            <Link href={`/blog/${post.slug}`} locale={post.locale} className={buttonVariants({ variant: "outline" })} target="_blank">
              <ExternalLink /> /{post.slug}
            </Link>
          ) : null
        }
      />
      <BlogEditor post={post} categories={categories} userId={user.id} defaultLocale={locale} translationViews={views} aiEnabled={translations.enabled} />
    </>
  );
}
