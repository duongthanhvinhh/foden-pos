"use server";

import { InfrastructureError } from "@/core/errors";
import { getAppContainer, getPublicContainer } from "@/infrastructure/container";
import { createFormAction, runAction } from "@/infrastructure/http/create-action";
import { contactMessageInputSchema } from "../domain/contact";

export const sendContactMessage = createFormAction(
  contactMessageInputSchema,
  async (input) => {
    const container = getPublicContainer();
    if (!container) throw new InfrastructureError("Supabase is not configured");
    await container.contact.submit(input);
  },
  { name: "contact.send" },
);

export async function markMessageRead(id: string) {
  return runAction("contact.markRead", async () => (await getAppContainer()).contact.markRead(id), { revalidate: ["/dashboard/profile"] });
}

export async function deleteMessage(id: string) {
  return runAction("contact.delete", async () => (await getAppContainer()).contact.delete(id), { revalidate: ["/dashboard/profile"] });
}
