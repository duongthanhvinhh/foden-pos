import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { mapPostgrestError, SupabaseCrudRepository } from "@/infrastructure/supabase/repository";
import { rowToEntity } from "@/infrastructure/supabase/mapper";
import {
  aiConversationSchema,
  aiInsightSchema,
  aiMessageSchema,
  type AiConversation,
  type AiConversationRepository,
  type AiInsight,
  type AiInsightRepository,
  type AiMessage,
  type AiMessageRepository,
  type InsightKind,
} from "../domain/ai";

export const createAiConversationRepository = (db: SupabaseClient): AiConversationRepository =>
  new SupabaseCrudRepository<AiConversation, { title: string }>(db, "ai_conversations", aiConversationSchema, "Conversation");

export class SupabaseAiMessageRepository implements AiMessageRepository {
  constructor(private readonly db: SupabaseClient) {}

  async listByConversation(conversationId: string, limit: number): Promise<AiMessage[]> {
    const { data, error } = await this.db
      .from("ai_messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw mapPostgrestError(error, "Message");
    return (data ?? []).map((r) => aiMessageSchema.parse(rowToEntity(r))).reverse();
  }

  async add(m: Pick<AiMessage, "conversationId" | "role" | "content" | "tokens">): Promise<AiMessage> {
    const { data, error } = await this.db
      .from("ai_messages")
      .insert({ conversation_id: m.conversationId, role: m.role, content: m.content, tokens: m.tokens })
      .select("*")
      .single();
    if (error) throw mapPostgrestError(error, "Message");
    await this.db.from("ai_conversations").update({ updated_at: new Date().toISOString() }).eq("id", m.conversationId);
    return aiMessageSchema.parse(rowToEntity(data));
  }
}

export class SupabaseAiInsightRepository implements AiInsightRepository {
  constructor(private readonly db: SupabaseClient) {}

  async latest(kind: InsightKind): Promise<AiInsight | null> {
    const { data, error } = await this.db
      .from("ai_insights")
      .select("*")
      .eq("kind", kind)
      .order("period_start", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw mapPostgrestError(error, "Insight");
    if (!data) return null;
    const parsed = aiInsightSchema.safeParse(rowToEntity(data));
    return parsed.success ? parsed.data : null;
  }

  async upsert(i: Pick<AiInsight, "kind" | "periodStart" | "score" | "content">): Promise<AiInsight> {
    const { data, error } = await this.db
      .from("ai_insights")
      .upsert({ kind: i.kind, period_start: i.periodStart, score: i.score, content: i.content }, { onConflict: "user_id,kind,period_start" })
      .select("*")
      .single();
    if (error) throw mapPostgrestError(error, "Insight");
    return aiInsightSchema.parse(rowToEntity(data));
  }
}
