import { Plus } from "lucide-react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { buttonVariants } from "@/components/ui/button";
import { getPathname } from "@/i18n/navigation";
import { getAppContainer } from "@/infrastructure/container";
import { Chat } from "./chat";
import { ConversationList } from "./conversation-list";
import { ASSISTANT_PATH } from "./paths";

/**
 * Shared by two routes: `/dashboard/assistant` (new chat) and `/dashboard/assistant/[id]`.
 *
 * Links between assistant pages are plain `<a>` (full page load) on purpose. In production
 * builds, client-side navigations from one assistant page to another intermittently never
 * committed (the URL and page stayed put; "New conversation" did nothing), while navigations
 * to other dashboard pages worked. It reproduced with `?c=`, `[[...id]]` and `[id]` routes, with
 * prefetch off and with `clientSegmentCache`, and not in `next dev`; the root cause is inside the
 * Next.js router. A full page load is ~0.3 s here and always shows the right conversation.
 */
export async function AssistantView({ selected }: { selected?: string }) {
  const locale = await getLocale();
  const localized = (path: string) => getPathname({ href: path, locale });
  const t = await getTranslations("ai");
  const d = await getTranslations("dashboard");
  const container = await getAppContainer();
  const assistant = await container.assistant();
  const conversations = await assistant.listConversations();
  const active = conversations.find((x) => x.id === selected);
  if (selected && !active) notFound();
  const history = active ? await assistant.history(active.id) : [];

  return (
    <>
      <PageHeader
        title={t("title")}
        description={container.aiConfigured ? t("subtitle") : d("aiNotConfigured")}
        actions={
          <a href={localized(ASSISTANT_PATH)} className={buttonVariants({ variant: "outline" })}>
            <Plus /> {t("newChat")}
          </a>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <p className="mb-2 px-2 text-xs font-semibold text-muted-foreground">{t("conversations")}</p>
          <ConversationList initial={conversations.map((c) => ({ id: c.id, title: c.title }))} activeId={active?.id} />
        </aside>
        <Chat
          key={active?.id ?? "new"}
          conversationId={active?.id}
          aiConfigured={container.aiConfigured}
          initialMessages={history.map((m) => ({ id: m.id, role: m.role, content: m.content }))}
        />
      </div>
    </>
  );
}
