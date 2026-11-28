"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Field, FieldGrid } from "@/components/shared/field";
import { ActionForm } from "@/components/shared/form-dialog";
import { RichTextEditor } from "@/components/shared/rich-text-editor";
import { Card } from "@/components/ui/card";
import { useRouter } from "@/i18n/navigation";
import type { BlogCategory, BlogPost } from "../domain/blog";
import type { TranslationView } from "@/modules/translation/domain/translation";
import { TranslationFields } from "@/modules/translation/presentation/translation-fields";
import { registerBlogImage, saveBlog } from "./actions";

export function BlogEditor({
  post,
  categories,
  userId,
  defaultLocale,
  translationViews,
  aiEnabled,
}: {
  post: BlogPost | null;
  categories: BlogCategory[];
  userId: string;
  defaultLocale: string;
  translationViews?: Record<string, TranslationView>;
  aiEnabled: boolean;
}) {
  const t = useTranslations("blog");
  const c = useTranslations("common");
  const router = useRouter();
  const [draftFolder] = useState(() => `drafts/${crypto.randomUUID().slice(0, 8)}`);

  return (
    <ActionForm
      action={saveBlog}
      hidden={{ id: post?.id }}
      onSuccess={(state) => {
        const id = state.status === "success" ? (state.data as { id?: string } | undefined)?.id : undefined;
        if (!post && id) router.replace(`/dashboard/blog/${id}`);
      }}
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="flex flex-col gap-4">
          <Field name="title" label={c("title")} defaultValue={post?.title} required />
          <RichTextEditor
            name="contentHtml"
            jsonName="contentJson"
            initialHtml={post?.contentHtml ?? ""}
            upload={{ userId, folder: post?.id ?? draftFolder }}
            onImageUploaded={({ url, path }) => void registerBlogImage({ blogId: post?.id ?? null, storagePath: path, url, alt: null })}
          />
          <Field name="excerpt" label={t("excerpt")} type="textarea" rows={3} defaultValue={post?.excerpt} />
          <TranslationFields
            showWrittenIn={false}
            contentLocale={(post?.locale ?? (defaultLocale === "vi" ? "vi" : "en")) as "en" | "vi"}
            views={translationViews}
            aiEnabled={aiEnabled}
            fields={[
              { name: "title", label: c("title") },
              { name: "excerpt", label: t("excerpt"), type: "textarea" },
              { name: "contentHtml", label: t("content"), type: "html" },
              { name: "seoTitle", label: t("seoTitle") },
              { name: "seoDescription", label: t("seoDescription"), type: "textarea" },
            ]}
          />
        </div>
        <Card className="flex h-fit flex-col gap-4 p-4 lg:sticky lg:top-20">
          <Field name="status" label={c("status")} type="select" defaultValue={post?.status ?? "draft"} options={[{ value: "draft", label: t("draft") }, { value: "published", label: t("published") }]} />
          <Field name="locale" label={t("postLocale")} type="select" defaultValue={post?.locale ?? defaultLocale} options={[{ value: "en", label: "English" }, { value: "vi", label: "Tiếng Việt" }]} /> {/* i18n-ignore: language names are shown in their own language */}
          <Field name="slug" label={t("slug")} hint={t("slugHint")} defaultValue={post?.slug} />
          <Field name="categoryId" label={c("category")} type="select" defaultValue={post?.categoryId ?? ""} options={[{ value: "", label: c("none") }, ...categories.map((x) => ({ value: x.id, label: x.name }))]} />
          <Field name="tags" label={c("tags")} hint={c("tagsHint")} defaultValue={post?.tags.join(", ")} />
          <Field name="coverUrl" label={t("cover")} type="url" defaultValue={post?.coverUrl} />
          <FieldGrid cols={2}>
            <Field name="seoTitle" label={t("seoTitle")} defaultValue={post?.seoTitle} className="sm:col-span-2" />
          </FieldGrid>
          <Field name="seoDescription" label={t("seoDescription")} type="textarea" rows={3} defaultValue={post?.seoDescription} />
        </Card>
      </div>
    </ActionForm>
  );
}
