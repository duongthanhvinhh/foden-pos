import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAppContainer } from "@/infrastructure/container";
import { assertRateLimit } from "@/infrastructure/http/rate-limit";
import { errorResponse } from "@/infrastructure/http/route";
import { insightKinds } from "@/modules/ai/domain/ai";

export const runtime = "nodejs";
export const maxDuration = 60;

const schema = z.object({ kind: z.enum(insightKinds), locale: z.enum(["en", "vi"]).default("en") });

export async function POST(request: NextRequest) {
  try {
    const { kind, locale } = schema.parse(await request.json());
    const container = await getAppContainer();
    assertRateLimit(`insight:${container.user.id}`, 6, 60_000);
    const insight = await container.insights.generate(kind, locale);
    revalidatePath("/[locale]/dashboard", "page");
    revalidatePath("/[locale]/dashboard/analytics", "page");
    return NextResponse.json(insight);
  } catch (error) {
    return errorResponse(error, "api/ai/insights", request);
  }
}
