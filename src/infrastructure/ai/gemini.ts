import "server-only";
import { GoogleGenAI, type Content, type Part } from "@google/genai";
import type { z } from "zod";
import { ExternalServiceError } from "@/core/errors";
import type { LanguageModel } from "@/modules/ai/domain/ai";
import { createLogger } from "@/infrastructure/logger";

const log = createLogger("gemini");
const MAX_TOOL_ROUNDS = 5;

/** Gemini adapter for the LanguageModel port (function calling + JSON mode). */
export class GeminiLanguageModel implements LanguageModel {
  private readonly client: GoogleGenAI;

  constructor(
    apiKey: string,
    private readonly model: string,
  ) {
    this.client = new GoogleGenAI({ apiKey });
  }

  async chatWithTools(params: Parameters<LanguageModel["chatWithTools"]>[0]) {
    const contents: Content[] = [
      ...params.history.map((t) => ({ role: t.role, parts: [{ text: t.content }] })),
      { role: "user", parts: [{ text: params.message }] },
    ];
    const functionDeclarations = params.tools.map((t) => ({
      name: t.name,
      description: t.description,
      parametersJsonSchema: t.parameters,
    }));

    try {
      for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
        const response = await this.client.models.generateContent({
          model: this.model,
          contents,
          config: { systemInstruction: params.system, temperature: 0.4, tools: [{ functionDeclarations }] },
        });

        const calls = response.functionCalls ?? [];
        if (calls.length === 0) {
          return { text: response.text ?? "", tokens: response.usageMetadata?.totalTokenCount ?? null };
        }

        const modelTurn = response.candidates?.[0]?.content;
        if (modelTurn) contents.push(modelTurn);

        const results: Part[] = await Promise.all(
          calls.map(async (call) => {
            const name = call.name ?? "unknown";
            let output: unknown;
            try {
              output = await params.executeTool({ name, args: (call.args ?? {}) as Record<string, unknown> });
            } catch (error) {
              log.warn("tool failed", { tool: name, error });
              output = { error: "Tool failed. Data is unavailable." };
            }
            log.debug("tool executed", { tool: name, round });
            return { functionResponse: { id: call.id, name, response: { result: output } } };
          }),
        );
        contents.push({ role: "user", parts: results });
      }
      return { text: "I needed too many steps to answer. Please narrow the question.", tokens: null };
    } catch (error) {
      log.error("chat failed", { error });
      throw new ExternalServiceError("Gemini", error);
    }
  }

  async generateJson<T>(params: { system: string; prompt: string; schema: z.ZodType<T>; jsonSchema: object }): Promise<T> {
    try {
      const response = await this.client.models.generateContent({
        model: this.model,
        contents: [{ role: "user", parts: [{ text: params.prompt }] }],
        config: {
          systemInstruction: params.system,
          temperature: 0.5,
          responseMimeType: "application/json",
          responseJsonSchema: params.jsonSchema,
        },
      });
      return params.schema.parse(JSON.parse(response.text ?? "{}"));
    } catch (error) {
      log.error("json generation failed", { error });
      throw new ExternalServiceError("Gemini", error);
    }
  }
}

/** Used when GEMINI_API_KEY is absent so the rest of the app keeps working. */
export class UnavailableLanguageModel implements LanguageModel {
  async chatWithTools(): Promise<never> {
    throw new ExternalServiceError("Gemini (GEMINI_API_KEY not configured)");
  }
  async generateJson(): Promise<never> {
    throw new ExternalServiceError("Gemini (GEMINI_API_KEY not configured)");
  }
}
