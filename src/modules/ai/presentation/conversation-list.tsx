"use client";

import { MessageSquare, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { ConfirmButton } from "@/components/shared/action-button";
import { cn } from "@/core/utils";
import { Link } from "@/i18n/navigation";
import { deleteConversation } from "./actions";
import { ASSISTANT_PATH, conversationPath } from "./paths";

type Item = { id: string; title: string };

/** Sidebar list of conversations; deleting the open one returns to a new chat. */
export function ConversationList({ items, activeId }: { items: Item[]; activeId?: string }) {
  const common = useTranslations("common");
  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((conv) => {
        const active = conv.id === activeId;
        return (
          <li key={conv.id} className="group flex items-center">
            <Link
              href={conversationPath(conv.id)}
              aria-current={active ? "page" : undefined}
              className={cn("flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-sm", active ? "bg-secondary font-medium" : "text-muted-foreground hover:text-foreground")}
            >
              <MessageSquare className="size-3.5 shrink-0" />
              <span className="truncate">{conv.title}</span>
            </Link>
            <ConfirmButton
              size="icon"
              variant="ghost"
              className="size-7 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
              aria-label={common("delete")}
              action={deleteConversation.bind(null, conv.id)}
              // Deleting the open conversation would leave its URL pointing at nothing.
              redirectTo={active ? ASSISTANT_PATH : undefined}
            >
              <Trash2 />
            </ConfirmButton>
          </li>
        );
      })}
    </ul>
  );
}
