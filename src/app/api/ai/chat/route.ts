import { NextResponse, type NextRequest } from "next/server";
import { getAppContainer } from "@/infrastructure/container";
import { assertRateLimit } from "@/infrastructure/http/rate-limit";
import { errorResponse } from "@/infrastructure/http/route";
import { chatRequestSchema } from "@/modules/ai/domain/ai";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const body = chatRequestSchema.parse(await request.json());
    const container = await getAppContainer();
    assertRateLimit(`chat:${container.user.id}`, 15, 60_000);
    const assistant = await container.assistant();
    return NextResponse.json(await assistant.chat(body));
  } catch (error) {
    return errorResponse(error, "api/ai/chat", request);
  }
}
