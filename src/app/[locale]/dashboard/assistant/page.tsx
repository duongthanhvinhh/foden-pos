import { MessageSquare, Plus, Trash2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ConfirmButton } from "@/components/shared/action-button";
import { PageHeader } from "@/components/shared/page-header";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/core/utils";
import { Link } from "@/i18n/navigation";
import { getAppContainer } from "@/infrastructure/container";
import { deleteConversation } from "@/modules/ai/presentation/actions";
import { Chat } from "@/modules/ai/presentation/chat";

export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c: selected } = await searchParams;
  const t = await getTranslations("ai");
  const d = await getTranslations("dashboard");
  const common = await getTranslations("common");
  const container = await getAppContainer();
  const assistant = await container.assistant();
  const conversations = await assistant.listConversations();
  const active = conversations.find((x) => x.id === selected);
  const history = active ? await assistant.history(active.id) : [];

  return (
    <>
      <PageHeader
        title={t("title")}
        description={container.aiConfigured ? t("subtitle") : d("aiNotConfigured")}
        actions={
          <Link href="/dashboard/assistant" className={buttonVariants({ variant: "outline" })}>
            <Plus /> {t("newChat")}
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <p className="mb-2 px-2 text-xs font-semibold text-muted-foreground">{t("conversations")}</p>
          <ul className="flex flex-col gap-0.5">
            {conversations.map((conv) => (
              <li key={conv.id} className="group flex items-center">
                <Link
                  href={{ pathname: "/dashboard/assistant", query: { c: conv.id } }}
                  className={cn("flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-sm", conv.id === active?.id ? "bg-secondary font-medium" : "text-muted-foreground hover:text-foreground")}
                >
                  <MessageSquare className="size-3.5 shrink-0" />
                  <span className="truncate">{conv.title}</span>
                </Link>
                <ConfirmButton size="icon" variant="ghost" className="size-7 opacity-0 group-hover:opacity-100 focus-visible:opacity-100" aria-label={common("delete")} action={deleteConversation.bind(null, conv.id)}>
                  <Trash2 />
                </ConfirmButton>
              </li>
            ))}
          </ul>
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
