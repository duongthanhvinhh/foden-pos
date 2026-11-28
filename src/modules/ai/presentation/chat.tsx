"use client";

import { Bot, Loader2, SendHorizontal, Sparkles, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Markdown } from "@/components/shared/markdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { getPathname } from "@/i18n/navigation";
import { conversationTitle } from "../domain/ai";
import { announceConversation } from "./conversation-list";
import { conversationPath } from "./paths";

type Message = { id: string; role: "user" | "model"; content: string };

export function Chat({ conversationId, initialMessages, aiConfigured }: { conversationId?: string; initialMessages: Message[]; aiConfigured: boolean }) {
  const t = useTranslations("ai");
  const locale = useLocale();
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentId, setCurrentId] = useState(conversationId);
  const bottom = useRef<HTMLDivElement>(null);

  // Block body on purpose: newer browsers return a Promise from scrollIntoView, and React would
  // treat any returned value as the effect's cleanup function ("destroy is not a function").
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, pending]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || pending) return;
    setError(null);
    setInput("");
    setMessages((m) => [...m, { id: crypto.randomUUID(), role: "user", content: message }]);
    setPending(true);
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: currentId, message, locale }),
      });
      const body = (await res.json()) as { conversationId?: string; reply?: string; error?: string };
      if (!res.ok || !body.reply) throw new Error(body.error ?? t("error"));
      setMessages((m) => [...m, { id: crypto.randomUUID(), role: "model", content: body.reply! }]);
      if (!currentId && body.conversationId) {
        setCurrentId(body.conversationId);
        // Give the new conversation its URL and sidebar entry without a client navigation or
        // router.refresh() (see assistant-view.tsx for why those are avoided on assistant pages).
        window.history.replaceState(null, "", getPathname({ href: conversationPath(body.conversationId), locale }));
        announceConversation({ id: body.conversationId, title: conversationTitle(message) });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t("error"));
    } finally {
      setPending(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  const suggestions = (["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"] as const).map((k) => t(k));

  return (
    <div className="flex h-[calc(100dvh-12rem)] min-h-[420px] flex-col rounded-xl border bg-card">
      <div className="flex-1 overflow-y-auto p-4 sm:p-6" aria-live="polite">
        {messages.length === 0 ? (
          <div className="mx-auto flex max-w-xl flex-col items-center pt-8 text-center">
            <div className="grid size-12 place-items-center rounded-2xl bg-accent text-accent-foreground">
              <Sparkles className="size-6" />
            </div>
            <p className="mt-4 text-sm text-muted-foreground">{t("empty")}</p>
            <div className="mt-6 grid w-full gap-2 sm:grid-cols-2">
              {suggestions.map((s) => (
                <button key={s} type="button" disabled={!aiConfigured} onClick={() => send(s)} className="rounded-lg border px-3 py-2 text-left text-sm transition-colors hover:border-primary/50 hover:bg-secondary disabled:opacity-50">
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ol className="flex flex-col gap-6">
            {messages.map((m) => (
              <li key={m.id} className="flex gap-3">
                <span className={`grid size-7 shrink-0 place-items-center rounded-full ${m.role === "model" ? "bg-accent text-accent-foreground" : "bg-secondary"}`} aria-hidden>
                  {m.role === "model" ? <Bot className="size-4" /> : <UserRound className="size-4" />}
                </span>
                <div className="min-w-0 flex-1 pt-0.5">{m.role === "model" ? <Markdown source={m.content} /> : <p className="text-sm whitespace-pre-wrap">{m.content}</p>}</div>
              </li>
            ))}
            {pending ? (
              <li className="flex items-center gap-3 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> {t("thinking")}
              </li>
            ) : null}
          </ol>
        )}
        {error ? <p role="alert" className="mt-4 text-sm text-destructive">{error}</p> : null}
        <div ref={bottom} />
      </div>
      <form onSubmit={onSubmit} className="flex items-end gap-2 border-t p-3">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send(input);
            }
          }}
          rows={1}
          placeholder={t("placeholder")}
          aria-label={t("placeholder")}
          disabled={!aiConfigured}
          className="max-h-40 min-h-10 resize-none"
        />
        <Button type="submit" size="icon" disabled={pending || !input.trim() || !aiConfigured} aria-label={t("send")}>
          <SendHorizontal />
        </Button>
      </form>
    </div>
  );
}
