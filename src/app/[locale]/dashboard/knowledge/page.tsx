import { Pin, Plus, Search, Trash2 } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ConfirmButton } from "@/components/shared/action-button";
import { Field } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn, truncate } from "@/core/utils";
import { Link } from "@/i18n/navigation";
import { getAppContainer } from "@/infrastructure/container";
import { tagCloud } from "@/modules/knowledge/domain/note";
import { deleteNoteCategory, saveNoteCategory } from "@/modules/knowledge/presentation/actions";

export default async function KnowledgePage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string; tag?: string }> }) {
  const { q, category, tag } = await searchParams;
  const t = await getTranslations("knowledge");
  const c = await getTranslations("common");
  const format = await getFormatter();
  const { knowledge } = await getAppContainer();
  const [notes, categories, all] = await Promise.all([
    knowledge.search({ query: q, categoryId: category, tag }),
    knowledge.listCategories(),
    knowledge.search({}),
  ]);
  const tags = tagCloud(all).slice(0, 24);
  const counts = new Map<string, number>();
  for (const n of all) if (n.categoryId) counts.set(n.categoryId, (counts.get(n.categoryId) ?? 0) + 1);
  const href = (p: { category?: string; tag?: string }) => ({ pathname: "/dashboard/knowledge", query: { ...(q ? { q } : {}), ...p } });
  const catById = new Map(categories.map((x) => [x.id, x]));

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        actions={
          <Link href="/dashboard/knowledge/new" className={buttonVariants()}>
            <Plus /> {t("new")}
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="flex flex-col gap-4">
          <nav className="flex flex-col gap-0.5" aria-label={c("category")}>
            <Link href={href({})} className={cn("rounded-lg px-2.5 py-1.5 text-sm", !category ? "bg-secondary font-medium" : "text-muted-foreground hover:text-foreground")}>
              {c("all")} <span className="float-right text-xs tabular-nums">{all.length}</span>
            </Link>
            {categories.map((cat) => (
              <div key={cat.id} className="group flex items-center">
                <Link href={href({ category: cat.id })} className={cn("flex-1 rounded-lg px-2.5 py-1.5 text-sm", category === cat.id ? "bg-secondary font-medium" : "text-muted-foreground hover:text-foreground")}>
                  {cat.icon} {cat.name} <span className="float-right text-xs tabular-nums">{counts.get(cat.id) ?? 0}</span>
                </Link>
                <ConfirmButton size="icon" variant="ghost" className="size-7 opacity-0 group-hover:opacity-100 focus-visible:opacity-100" aria-label={c("delete")} action={deleteNoteCategory.bind(null, cat.id)}>
                  <Trash2 />
                </ConfirmButton>
              </div>
            ))}
          </nav>
          <FormDialog title={t("newCategory")} action={saveNoteCategory} trigger={<Button size="sm" variant="outline"><Plus /> {t("newCategory")}</Button>}>
            <Field name="name" label={c("title")} required />
            <Field name="icon" label={t("iconEmoji")} />
          </FormDialog>
          {tags.length ? (
            <div className="flex flex-wrap gap-1.5">
              {tags.map((x) => (
                <Link key={x.tag} href={href({ tag: tag === x.tag ? undefined : x.tag, category })}>
                  <Badge variant={tag === x.tag ? "default" : "secondary"}>#{x.tag} {x.count}</Badge>
                </Link>
              ))}
            </div>
          ) : null}
        </aside>
        <div className="flex flex-col gap-4">
          <form role="search" className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input name="q" defaultValue={q} placeholder={t("searchPlaceholder")} className="pl-9" aria-label={c("search")} />
            {category ? <input type="hidden" name="category" value={category} /> : null}
          </form>
          {notes.length === 0 ? (
            <EmptyState title={t("empty")} />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {notes.map((n) => (
                <Link key={n.id} href={`/dashboard/knowledge/${n.id}`} className="group">
                  <Card className="h-full p-4 transition-colors group-hover:border-primary/50">
                    <div className="flex items-start gap-2">
                      <p className="flex-1 font-medium">{n.title}</p>
                      {n.pinned ? <Pin className="size-4 text-primary" aria-label={t("pinned")} /> : null}
                    </div>
                    <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{truncate(n.contentText, 220)}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      {n.categoryId && catById.get(n.categoryId) ? <Badge variant="outline">{catById.get(n.categoryId)?.name}</Badge> : null}
                      {n.tags.map((tg) => <span key={tg}>#{tg}</span>)}
                      <span className="ml-auto">{t("updated", { date: format.relativeTime(new Date(n.updatedAt)) })}</span>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
