import { ArrowLeft, Trash2 } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ConfirmButton } from "@/components/shared/action-button";
import { PageHeader } from "@/components/shared/page-header";
import { Link } from "@/i18n/navigation";
import { getAppContainer } from "@/infrastructure/container";
import { deleteNote } from "@/modules/knowledge/presentation/actions";
import { NoteEditor } from "@/modules/knowledge/presentation/note-editor";

const uuid = /^[0-9a-f-]{36}$/i;

export default async function NotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations("knowledge");
  const c = await getTranslations("common");
  const { knowledge } = await getAppContainer();
  if (id !== "new" && !uuid.test(id)) notFound();
  const [note, categories] = await Promise.all([id === "new" ? null : knowledge.get(id).catch(() => null), knowledge.listCategories()]);
  if (id !== "new" && !note) notFound();

  return (
    <>
      <Link href="/dashboard/knowledge" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> {t("title")}
      </Link>
      <PageHeader
        title={note ? t("edit") : t("new")}
        actions={
          note ? (
            <ConfirmButton variant="outline" action={deleteNote.bind(null, note.id)} redirectTo="/dashboard/knowledge">
              <Trash2 /> {c("delete")}
            </ConfirmButton>
          ) : null
        }
      />
      <NoteEditor note={note} categories={categories} />
    </>
  );
}
