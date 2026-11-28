import { AssistantView } from "@/modules/ai/presentation/assistant-view";

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AssistantView selected={id} />;
}
