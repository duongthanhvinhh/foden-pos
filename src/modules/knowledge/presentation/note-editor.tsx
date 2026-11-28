"use client";

import { useTranslations } from "next-intl";
import { Field, FieldGrid } from "@/components/shared/field";
import { ActionForm } from "@/components/shared/form-dialog";
import { RichTextEditor } from "@/components/shared/rich-text-editor";
import { useRouter } from "@/i18n/navigation";
import type { Note, NoteCategory } from "../domain/note";
import { saveNote } from "./actions";

export function NoteEditor({ note, categories }: { note: Note | null; categories: NoteCategory[] }) {
  const t = useTranslations("knowledge");
  const c = useTranslations("common");
  const router = useRouter();
  return (
    <ActionForm
      action={saveNote}
      hidden={{ id: note?.id }}
      onSuccess={(state) => {
        const id = state.status === "success" ? (state.data as { id?: string } | undefined)?.id : undefined;
        if (!note && id) router.replace(`/dashboard/knowledge/${id}`);
      }}
    >
      <FieldGrid cols={3}>
        <Field name="title" label={c("title")} defaultValue={note?.title} required className="sm:col-span-3" />
        <Field
          name="categoryId"
          label={c("category")}
          type="select"
          defaultValue={note?.categoryId ?? ""}
          options={[{ value: "", label: c("none") }, ...categories.map((cat) => ({ value: cat.id, label: `${cat.icon ?? ""} ${cat.name}`.trim() }))]}
        />
        <Field name="tags" label={c("tags")} hint={c("tagsHint")} defaultValue={note?.tags.join(", ")} />
        <Field name="pinned" label={t("pinned")} type="checkbox" defaultValue={note?.pinned ?? false} className="self-end pb-2" />
      </FieldGrid>
      <RichTextEditor name="contentHtml" initialHtml={note?.contentHtml ?? ""} />
    </ActionForm>
  );
}
