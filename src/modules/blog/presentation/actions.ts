"use server";

import { z } from "zod";
import { ValidationError } from "@/core/errors";
import { getAppContainer } from "@/infrastructure/container";
import { createFormAction, runAction, uuidArg, withOptionalId } from "@/infrastructure/http/create-action";
import { translatableFields } from "@/modules/translation/domain/translation";
import { scheduleTranslation } from "@/modules/translation/presentation/schedule";
import { blogCategoryInputSchema, blogPostInputSchema } from "../domain/blog";

const paths = ["/", "/blog", "/blog/[slug]", "/dashboard/blog", "/dashboard/analytics"];

export const saveBlog = createFormAction(
  withOptionalId(blogPostInputSchema),
  async ({ id, ...input }, raw) => {
    const c = await getAppContainer();
    const post = await c.blog.save(id ?? null, input);
    scheduleTranslation(
      c.translations,
      {
        entityType: "blog",
        entityId: post.id,
        sourceLocale: post.locale,
        sourceFields: Object.fromEntries(translatableFields.blog.map((f) => [f, post[f]])),
        isPublic: post.status === "published",
      },
      raw,
      paths,
    );
    return { id: post.id, slug: post.slug };
  },
  { name: "blog.save", revalidate: paths },
);

export const saveBlogCategory = createFormAction(
  blogCategoryInputSchema,
  async ({ name }) => void (await (await getAppContainer()).blog.createCategory(name)),
  { name: "blog.saveCategory", revalidate: ["/dashboard/blog"] },
);

export async function deleteBlog(id: string) {
  return runAction("blog.delete", async () => (await getAppContainer()).blog.delete(uuidArg.parse(id)), { revalidate: paths });
}

export async function deleteBlogCategory(id: string) {
  return runAction("blog.deleteCategory", async () => (await getAppContainer()).blog.deleteCategory(uuidArg.parse(id)), { revalidate: ["/dashboard/blog"] });
}

const imageSchema = z.object({
  blogId: z.string().uuid().nullable(),
  storagePath: z.string().min(1).max(500),
  url: z.string().url(),
  alt: z.string().max(200).nullable(),
});

/** Records an image the browser uploaded directly to Storage (path must be inside the user's folder). */
export async function registerBlogImage(input: z.input<typeof imageSchema>) {
  return runAction("blog.registerImage", async () => {
    const c = await getAppContainer();
    const data = imageSchema.parse(input);
    if (!data.storagePath.startsWith(`${c.user.id}/`)) throw new ValidationError("Invalid storage path", {}, { key: "storageFolder" });
    await c.blogImages.register(data);
  });
}
