import type { Clock } from "@/core/clock";
import { ForbiddenError, NotFoundError } from "@/core/errors";
import { startOfMonth, startOfWeek } from "@/core/dates";
import type { SnapshotService } from "@/modules/analytics/application/snapshot.service";
import {
  conversationTitle,
  insightContentSchema,
  type AiConversationRepository,
  type AiInsight,
  type AiInsightRepository,
  type AiMessageRepository,
  type ChatRequest,
  type InsightKind,
  type LanguageModel,
} from "../domain/ai";
import { toolDefinitions, type ToolExecutor } from "./tools";

const HISTORY_LIMIT = 20;

export function systemPrompt(params: { today: string; timeZone: string; ownerName: string }): string {
  return [
    `You are the personal AI chief-of-staff inside ${params.ownerName || "the owner"}'s Personal Operating System.`,
    `Today is ${params.today} (timezone ${params.timeZone}). Resolve relative dates ("today", "tomorrow", "this week", "hôm nay", "ngày mai") against this date.`,
    "You can read the owner's goals, calendar, learning (IELTS, Chinese/HSK, Master's degree), habits, sports and reading data through tools. Always call the relevant tool before answering questions about their data. Never invent data that tools did not return; if data is missing, say so and suggest what to track.",
    "Answer in the same language as the user's message (Vietnamese or English).",
    "Be concise, concrete and actionable. Use short Markdown lists and headings when helpful. For plans (e.g. a 6-month IELTS plan, an HSK4 roadmap, becoming a Tech Lead or AI Engineer), ground them in the owner's current level, available study time and existing goals, and break them into phases with weekly targets.",
    "You are read-only: if the user asks you to create or change records, give them the exact values to enter instead.",
  ].join("\n");
}

export class AssistantService {
  constructor(
    private readonly deps: {
      model: LanguageModel;
      conversations: AiConversationRepository;
      messages: AiMessageRepository;
      tools: ToolExecutor;
      clock: Clock;
      /** Resolved lazily, only when a message is sent. */
      ownerName: () => Promise<string>;
      aiEnabled: boolean;
    },
  ) {}

  listConversations() {
    return this.deps.conversations.list({ orderBy: [{ field: "updatedAt", ascending: false }], limit: 30 });
  }

  history(conversationId: string) {
    return this.deps.messages.listByConversation(conversationId, 100);
  }

  deleteConversation(id: string) {
    return this.deps.conversations.delete(id);
  }

  async chat(request: ChatRequest): Promise<{ conversationId: string; reply: string }> {
    const { model, conversations, messages, tools, clock } = this.deps;
    if (!this.deps.aiEnabled) throw new ForbiddenError("AI assistant is disabled in settings", { key: "aiDisabled" });

    let conversationId = request.conversationId;
    if (conversationId) {
      const existing = await conversations.findById(conversationId);
      if (!existing) throw new NotFoundError("Conversation", conversationId);
    } else {
      conversationId = (await conversations.create({ title: conversationTitle(request.message) })).id;
    }

    const [history, ownerName] = await Promise.all([messages.listByConversation(conversationId, HISTORY_LIMIT), this.deps.ownerName()]);
    await messages.add({ conversationId, role: "user", content: request.message, tokens: null });

    const { text, tokens } = await model.chatWithTools({
      system: systemPrompt({ today: clock.today(), timeZone: clock.timeZone, ownerName }),
      history: history.map((m) => ({ role: m.role, content: m.content })),
      message: request.message,
      tools: toolDefinitions,
      executeTool: (call) => tools.execute(call),
    });

    const reply = text.trim() || "I could not produce an answer. Please rephrase your question.";
    await messages.add({ conversationId, role: "model", content: reply, tokens });
    return { conversationId, reply };
  }
}

const insightJsonSchema = {
  type: "object",
  properties: {
    headline: { type: "string" },
    summary: { type: "string" },
    highlights: { type: "array", items: { type: "string" } },
    concerns: { type: "array", items: { type: "string" } },
    recommendations: { type: "array", items: { type: "string" } },
    focusForNextPeriod: { type: "string" },
  },
  required: ["headline", "summary", "highlights", "concerns", "recommendations", "focusForNextPeriod"],
};

export class InsightService {
  constructor(
    private readonly deps: {
      model: LanguageModel;
      insights: AiInsightRepository;
      snapshot: SnapshotService;
      clock: Clock;
    },
  ) {}

  periodStart(kind: InsightKind): string {
    const today = this.deps.clock.today();
    return kind === "daily" ? today : kind === "weekly" ? startOfWeek(today) : startOfMonth(today);
  }

  latest(kind: InsightKind) {
    return this.deps.insights.latest(kind);
  }

  /** Generates (or refreshes) the insight for the current period; the score is deterministic. */
  async generate(kind: InsightKind, locale: "en" | "vi"): Promise<AiInsight> {
    const snapshot = await this.deps.snapshot.build();
    const content = await this.deps.model.generateJson({
      system:
        "You are a performance coach analysing a person's life-management data. Be specific, reference the numbers, and keep each list item under 25 words. Do not invent data.",
      prompt: [
        `Write a ${kind} review in ${locale === "vi" ? "Vietnamese" : "English"}.`,
        `The deterministic productivity score is ${snapshot.productivity.score}/100 (${snapshot.productivity.grade}); explain it using the breakdown.`,
        "Cover learning, goals (especially those behind schedule), habits, sports and reading. Recommendations must be concrete actions for the next period.",
        "DATA:",
        JSON.stringify(snapshot),
      ].join("\n"),
      schema: insightContentSchema,
      jsonSchema: insightJsonSchema,
    });
    return this.deps.insights.upsert({ kind, periodStart: this.periodStart(kind), score: snapshot.productivity.score, content });
  }
}
