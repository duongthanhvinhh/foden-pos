import { z } from "zod";
import { entityBase, nullableString } from "@/core/entity";

export const contactMessageInputSchema = z.object({
  name: z.string().trim().min(1, "Required").max(120),
  email: z.string().trim().email("Invalid email").max(200),
  subject: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(200).nullable()),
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
  name: z.string(),
  email: z.string(),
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
