import { Eye, FileText, Plus, Trash2 } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ConfirmButton } from "@/components/shared/action-button";
import { Field } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { EmptyState, PageHeader, Section } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { getAppContainer } from "@/infrastructure/container";
import { blogStats } from "@/modules/blog/domain/blog";
import { deleteBlog, deleteBlogCategory, saveBlogCategory } from "@/modules/blog/presentation/actions";

export default async function BlogAdminPage() {
  const t = await getTranslations("blog");
  const c = await getTranslations("common");
  const a = await getTranslations("analytics");
  const format = await getFormatter();
  const { blog } = await getAppContainer();
  const [posts, categories] = await Promise.all([blog.list(), blog.listCategories()]);
  const stats = blogStats(posts);

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        actions={
          <Link href="/dashboard/blog/new" className={buttonVariants()}>
            <Plus /> {t("newPost")}
          </Link>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label={a("posts")} value={stats.total} hint={`${stats.drafts} ${t("draft").toLowerCase()}`} icon={FileText} />
        <StatCard label={a("published")} value={stats.published} icon={FileText} />
        <StatCard label={a("views")} value={stats.views} icon={Eye} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
        {posts.length === 0 ? (
          <EmptyState title={t("empty")} />
        ) : (
          <Card className="divide-y">
            {posts.map((p) => (
              <div key={p.id} className="flex items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <Link href={`/dashboard/blog/${p.id}`} className="font-medium hover:text-primary-strong">
                    {p.title}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    /{p.slug} · {p.locale.toUpperCase()} · {t("readingTime", { minutes: p.readingTime })} · {format.relativeTime(new Date(p.updatedAt))}
                  </p>
                </div>
                <Badge variant={p.status === "published" ? "default" : "secondary"}>{p.status === "published" ? t("published") : t("draft")}</Badge>
                <ConfirmButton size="icon" variant="ghost" aria-label={c("delete")} action={deleteBlog.bind(null, p.id)}>
                  <Trash2 />
                </ConfirmButton>
              </div>
            ))}
          </Card>
        )}
        <Section
          title={t("categories")}
          actions={
            <FormDialog title={t("newCategory")} action={saveBlogCategory} trigger={<Button size="sm" variant="ghost"><Plus /></Button>}>
              <Field name="name" label={c("title")} required />
            </FormDialog>
          }
        >
          <Card className="divide-y">
            {categories.length === 0 ? <p className="p-3 text-sm text-muted-foreground">—</p> : null}
            {categories.map((cat) => (
              <div key={cat.id} className="flex items-center justify-between p-2.5 pl-3 text-sm">
                {cat.name}
                <ConfirmButton size="icon" variant="ghost" className="size-7" aria-label={c("delete")} action={deleteBlogCategory.bind(null, cat.id)}>
                  <Trash2 />
                </ConfirmButton>
              </div>
            ))}
          </Card>
        </Section>
      </div>
    </>
  );
}
