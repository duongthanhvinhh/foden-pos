import { z } from "zod";
import { entityBase } from "@/core/entity";
import type { CrudRepository } from "@/core/repository";

export const aiConversationSchema = z.object({ ...entityBase, title: z.string() });
export type AiConversation = z.infer<typeof aiConversationSchema>;

export const aiMessageSchema = z.object({
  ...entityBase,
  conversationId: z.string().uuid(),
  role: z.enum(["user", "model"]),
  content: z.string(),
  tokens: z.number().int().nullable(),
});
export type AiMessage = z.infer<typeof aiMessageSchema>;

export const chatRequestSchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().trim().min(1).max(4000),
  locale: z.enum(["en", "vi"]).default("en"),
});
export type ChatRequest = z.infer<typeof chatRequestSchema>;

export const insightKinds = ["daily", "weekly", "monthly"] as const;
export type InsightKind = (typeof insightKinds)[number];

/** Structured output requested from the model (JSON mode). */
export const insightContentSchema = z.object({
  headline: z.string(),
  summary: z.string(),
  highlights: z.array(z.string()).max(8),
  concerns: z.array(z.string()).max(8),
  recommendations: z.array(z.string()).max(8),
  focusForNextPeriod: z.string(),
});
export type InsightContent = z.infer<typeof insightContentSchema>;

export const aiInsightSchema = z.object({
  ...entityBase,
  kind: z.enum(insightKinds),
  periodStart: z.string(),
  score: z.number().int().nullable(),
  content: insightContentSchema,
});
export type AiInsight = z.infer<typeof aiInsightSchema>;

export type AiConversationRepository = CrudRepository<AiConversation, { title: string }>;
export interface AiMessageRepository {
  listByConversation(conversationId: string, limit: number): Promise<AiMessage[]>;
  add(message: Pick<AiMessage, "conversationId" | "role" | "content" | "tokens">): Promise<AiMessage>;
}
export interface AiInsightRepository {
  latest(kind: InsightKind): Promise<AiInsight | null>;
  upsert(insight: Pick<AiInsight, "kind" | "periodStart" | "score" | "content">): Promise<AiInsight>;
}

/** Port implemented by the Gemini gateway (Dependency Inversion). */
export interface ToolCall {
  name: string;
  args: Record<string, unknown>;
}
export interface ChatTurn {
  role: "user" | "model";
  content: string;
}
export interface LanguageModel {
  chatWithTools(params: {
    system: string;
    history: ChatTurn[];
    message: string;
    tools: ToolDefinition[];
    executeTool: (call: ToolCall) => Promise<unknown>;
  }): Promise<{ text: string; tokens: number | null }>;
  generateJson<T>(params: { system: string; prompt: string; schema: z.ZodType<T>; jsonSchema: object }): Promise<T>;
}

export interface ToolDefinition {
  name: string;
  description: string;
  /** JSON Schema for the arguments. */
  parameters: object;
}

export function conversationTitle(firstMessage: string): string {
  const clean = firstMessage.replace(/\s+/g, " ").trim();
  return clean.length > 60 ? `${clean.slice(0, 57)}…` : clean || "New conversation";
}
