/** App paths (without locale) of the assistant: a new chat, or one conversation per path segment. */
export const ASSISTANT_PATH = "/dashboard/assistant";
/** Route files to revalidate after a conversation changes (the list is shown on both). */
export const ASSISTANT_ROUTES = [ASSISTANT_PATH, `${ASSISTANT_PATH}/[id]`] as const;

export const conversationPath = (id: string) => `${ASSISTANT_PATH}/${id}`;
