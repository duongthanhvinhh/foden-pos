"use server";

import { getAppContainer } from "@/infrastructure/container";
import { runAction, uuidArg } from "@/infrastructure/http/create-action";
import { ASSISTANT_ROUTES } from "./paths";

export async function deleteConversation(id: string) {
  return runAction(
    "ai.deleteConversation",
    async () => (await (await getAppContainer()).assistant()).deleteConversation(uuidArg.parse(id)),
    { revalidate: ASSISTANT_ROUTES },
  );
}
