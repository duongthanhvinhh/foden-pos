import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { mapPostgrestError } from "@/infrastructure/supabase/repository";
import { rowToEntity } from "@/infrastructure/supabase/mapper";
import { contactMessageSchema, type ContactMessage, type ContactRepository } from "../domain/contact";

export class SupabaseContactRepository implements ContactRepository {
  constructor(private readonly db: SupabaseClient) {}

  async submit(ownerId: string, input: { name: string; email: string; subject: string | null; message: string }) {
    // No .select(): anonymous callers have no read access to the inserted row.
    const { error } = await this.db.from("contact_messages").insert({ owner_id: ownerId, ...input });
    if (error) throw mapPostgrestError(error, "Message");
  }

  async listInbox(limit = 50): Promise<ContactMessage[]> {
    const { data, error } = await this.db.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(limit);
    if (error) throw mapPostgrestError(error, "Message");
    return (data ?? []).map((r) => contactMessageSchema.parse(rowToEntity(r)));
  }

  async markRead(id: string) {
    const { error } = await this.db.from("contact_messages").update({ is_read: true }).eq("id", id);
    if (error) throw mapPostgrestError(error, "Message");
  }

  async delete(id: string) {
    const { error } = await this.db.from("contact_messages").delete().eq("id", id);
    if (error) throw mapPostgrestError(error, "Message");
  }
}
