import { Plus } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getAppContainer } from "@/infrastructure/container";
import { Chat } from "./chat";
import { ConversationList } from "./conversation-list";
import { ASSISTANT_PATH } from "./paths";

/** Shared by two routes: `/dashboard/assistant` (new chat) and `/dashboard/assistant/[id]`. */
export async function AssistantView({ selected }: { selected?: string }) {
  const t = await getTranslations("ai");
  const d = await getTranslations("dashboard");
  const container = await getAppContainer();
  const assistant = container.assistant();
  // In parallel: RLS already limits messages to the owner; an unknown id still 404s below.
  const [conversations, history] = await Promise.all([assistant.listConversations(), selected ? assistant.history(selected) : Promise.resolve([])]);
  const active = conversations.find((x) => x.id === selected);
  if (selected && !active) notFound();

  return (
    <>
      <PageHeader
        title={t("title")}
        description={container.aiConfigured ? t("subtitle") : d("aiNotConfigured")}
        actions={
          <Link href={ASSISTANT_PATH} className={buttonVariants({ variant: "outline" })}>
            <Plus /> {t("newChat")}
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <p className="mb-2 px-2 text-xs font-semibold text-muted-foreground">{t("conversations")}</p>
          <ConversationList items={conversations.map((c) => ({ id: c.id, title: c.title }))} activeId={active?.id} />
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
