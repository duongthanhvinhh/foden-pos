"use client";

import { MessageSquare, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { ConfirmButton } from "@/components/shared/action-button";
import { cn } from "@/core/utils";
import { getPathname } from "@/i18n/navigation";
import { deleteConversation } from "./actions";
import { ASSISTANT_PATH, conversationPath } from "./paths";

type Item = { id: string; title: string };

/** Fired by the chat when its first reply creates a conversation. */
export const CONVERSATION_CREATED = "pos:conversation-created";

export function announceConversation(item: Item) {
  window.dispatchEvent(new CustomEvent<Item>(CONVERSATION_CREATED, { detail: item }));
}

/**
 * Sidebar list of conversations. It updates itself when the chat creates a conversation, so no
 * router.refresh() is needed (assistant pages avoid client navigations; see assistant-view.tsx).
 * Links are plain `<a>` for the same reason.
 */
export function ConversationList({ initial, activeId: initialActive }: { initial: Item[]; activeId?: string }) {
  const common = useTranslations("common");
  const locale = useLocale();
  const [items, setItems] = useState(initial);
  const [activeId, setActiveId] = useState(initialActive);
  // A fresh server render (e.g. after a delete revalidates the page) replaces the local list.
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setItems(initial);
  }

  useEffect(() => {
    const onCreated = (e: Event) => {
      const item = (e as CustomEvent<Item>).detail;
      setItems((list) => (list.some((x) => x.id === item.id) ? list : [item, ...list]));
      setActiveId(item.id);
    };
    window.addEventListener(CONVERSATION_CREATED, onCreated);
    return () => window.removeEventListener(CONVERSATION_CREATED, onCreated);
  }, []);

  const href = (path: string) => getPathname({ href: path, locale });

  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((conv) => {
        const active = conv.id === activeId;
        return (
          <li key={conv.id} className="group flex items-center">
            <a
              href={href(conversationPath(conv.id))}
              aria-current={active ? "page" : undefined}
              className={cn("flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-sm", active ? "bg-secondary font-medium" : "text-muted-foreground hover:text-foreground")}
            >
              <MessageSquare className="size-3.5 shrink-0" />
              <span className="truncate">{conv.title}</span>
            </a>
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
