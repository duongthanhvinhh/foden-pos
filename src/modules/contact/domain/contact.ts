import { z } from "zod";
import { entityBase, nullableString } from "@/core/entity";

/** Anonymous by design: visitors send only a subject and a message (no name or email). */
export const contactMessageInputSchema = z.object({
  subject: z.string().trim().min(1, "Required").max(200),
  message: z.string().trim().min(10, "At least 10 characters").max(5000),
  /** Honeypot: must stay empty. Bots fill every field. */
  website: z.string().max(0).optional().or(z.literal("")),
  /** Epoch ms when the form rendered; submissions under 3 s are treated as bots. */
  renderedAt: z.coerce.number().optional(),
});
export type ContactMessageInput = z.infer<typeof contactMessageInputSchema>;

export const contactMessageSchema = z.object({
  ...entityBase,
  ownerId: z.string().uuid(),
  /** Only on messages received before the form became anonymous. */
  name: nullableString,
  email: nullableString,
  subject: nullableString,
  message: z.string(),
  isRead: z.boolean(),
});
export type ContactMessage = z.infer<typeof contactMessageSchema>;

export function isLikelySpam(input: ContactMessageInput, now: number): boolean {
  if (input.website) return true;
  if (input.renderedAt && now - input.renderedAt < 3000) return true;
  const links = (input.message.match(/https?:\/\//g) ?? []).length;
  return links > 3;
}

export interface ContactRepository {
  submit(ownerId: string, input: Omit<ContactMessageInput, "website" | "renderedAt">): Promise<void>;
  listInbox(limit?: number): Promise<ContactMessage[]>;
  markRead(id: string): Promise<void>;
  delete(id: string): Promise<void>;
}
