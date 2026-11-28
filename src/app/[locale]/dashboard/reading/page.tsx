import { BookCheck, BookOpen, FileText, NotebookPen, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ConfirmButton } from "@/components/shared/action-button";
import { Field, FieldGrid } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PersistentTabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getAppContainer } from "@/infrastructure/container";
import { bookStatuses, type Book } from "@/modules/reading/domain/book";
import { deleteBook, deleteBookNote, saveBook, saveBookNote } from "@/modules/reading/presentation/actions";

export default async function ReadingPage() {
  const t = await getTranslations("reading");
  const format = await getFormatter();
  const c = await getTranslations("common");
  const { reading, prefs } = await getAppContainer();
  const { books, stats } = await reading.overview(prefs.monthlyReadingGoal);

  const form = (b?: Book) => (
    <FieldGrid>
      <Field name="title" label={c("title")} defaultValue={b?.title} required className="sm:col-span-2" />
      <Field name="author" label={t("author")} defaultValue={b?.author} />
      <Field name="status" label={c("status")} type="select" defaultValue={b?.status ?? "reading"} options={bookStatuses.map((s) => ({ value: s, label: t(s) }))} />
      <Field name="totalPages" label={t("totalPages")} type="number" min={1} defaultValue={b?.totalPages} />
      <Field name="currentPage" label={t("currentPage")} type="number" min={0} defaultValue={b?.currentPage ?? 0} />
      <Field name="rating" label={t("rating")} type="number" min={1} max={5} defaultValue={b?.rating} />
      <Field name="coverUrl" label={t("cover")} type="url" defaultValue={b?.coverUrl} />
      <Field name="startedAt" label={t("startedAt")} type="date" defaultValue={b?.startedAt} />
      <Field name="finishedAt" label={t("finishedAt")} type="date" defaultValue={b?.finishedAt} />
    </FieldGrid>
  );

  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} actions={<FormDialog title={t("new")} action={saveBook} wide trigger={<Button><Plus /> {t("new")}</Button>}>{form()}</FormDialog>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("monthlyGoal")} value={`${stats.completedThisMonth}/${stats.monthlyGoal}`} hint={t("booksThisMonth", { done: stats.completedThisMonth, goal: stats.monthlyGoal })} icon={BookCheck} />
        <StatCard label={t("reading")} value={stats.reading} icon={BookOpen} />
        <StatCard label={t("thisYear")} value={stats.completedThisYear} hint={stats.averageRating ? `★ ${stats.averageRating}` : undefined} icon={Star} />
        <StatCard label={t("pagesRead")} value={format.number(stats.pagesRead)} icon={FileText} />
      </div>
      <Progress value={stats.monthlyGoalProgress} className="mb-6" label={t("monthlyGoal")} />
      <PersistentTabs storageKey="reading" defaultValue="reading">
        <TabsList>
          {bookStatuses.map((s) => (
            <TabsTrigger key={s} value={s}>
              {t(s)} ({books.filter((b) => b.book.status === s).length})
            </TabsTrigger>
          ))}
        </TabsList>
        {bookStatuses.map((s) => {
          const list = books.filter((b) => b.book.status === s);
          return (
            <TabsContent key={s} value={s}>
              {list.length === 0 ? (
                <EmptyState title={t("empty")} />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {list.map(({ book, progress, notes }) => (
                    <Card key={book.id} className="flex flex-col gap-3 p-5">
                      <div className="flex items-start gap-3">
                        {book.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element -- arbitrary external cover hosts
                          <img src={book.coverUrl} alt="" className="h-20 w-14 shrink-0 rounded border object-cover" loading="lazy" />
                        ) : (
                          <div className="grid h-20 w-14 shrink-0 place-items-center rounded border bg-muted text-xl" aria-hidden>📖</div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">{book.title}</p>
                          <p className="text-sm text-muted-foreground">{book.author}</p>
                          {book.rating ? <p className="text-xs text-warning" aria-label={`${book.rating}/5`}>{"★".repeat(book.rating)}{"☆".repeat(5 - book.rating)}</p> : null}
                        </div>
                        <div className="flex">
                          <FormDialog title={t("edit")} action={saveBook} hidden={{ id: book.id }} wide trigger={<Button size="icon" variant="ghost" aria-label={c("edit")}><Pencil /></Button>}>
                            {form(book)}
                          </FormDialog>
                          <ConfirmButton size="icon" variant="ghost" aria-label={c("delete")} action={deleteBook.bind(null, book.id)}>
                            <Trash2 />
                          </ConfirmButton>
                        </div>
                      </div>
                      {book.status !== "wishlist" ? (
                        <div>
                          <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                            <span>{book.currentPage}/{book.totalPages ?? "?"}</span>
                            <span className="tabular-nums">{progress}%</span>
                          </div>
                          <Progress value={progress} label={book.title} />
                        </div>
                      ) : null}
                      {notes.length ? (
                        <ul className="space-y-2 border-t pt-3 text-sm">
                          {notes.slice(0, 3).map((n) => (
                            <li key={n.id} className="flex gap-2">
                              <span className="min-w-0 flex-1 text-muted-foreground">
                                {n.page ? <span className="mr-1 font-mono text-xs">p.{n.page}</span> : null}
                                {n.content}
                              </span>
                              <ConfirmButton size="icon" variant="ghost" className="size-6" aria-label={c("delete")} action={deleteBookNote.bind(null, n.id)}>
                                <Trash2 />
                              </ConfirmButton>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      <FormDialog title={t("addNote")} action={saveBookNote} hidden={{ bookId: book.id }} trigger={<Button size="sm" variant="outline" className="self-start"><NotebookPen /> {t("addNote")}</Button>}>
                        <Field name="page" label={t("page")} type="number" min={0} />
                        <Field name="content" label={c("notes")} type="textarea" required rows={5} />
                      </FormDialog>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          );
        })}
      </PersistentTabs>
    </>
  );
}
