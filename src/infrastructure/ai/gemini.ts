import "server-only";
import { GoogleGenAI, type Content, type GenerateContentParameters, type GenerateContentResponse, type Part } from "@google/genai";
import type { z } from "zod";
import { ExternalServiceError } from "@/core/errors";
import type { LanguageModel } from "@/modules/ai/domain/ai";
import { createLogger } from "@/infrastructure/logger";
import { isModelUnavailableError, isSlowModelError, isTransientGeminiError } from "./transient";

const log = createLogger("gemini");
const MAX_TOOL_ROUNDS = 5;
/** Waits before each retry of the primary model on transient errors. */
const RETRY_DELAYS_MS = [1_000, 3_000];
/** Per-call deadline, so a stalled model fails fast instead of eating the route's whole time budget. */
const PRIMARY_TIMEOUT_MS = 15_000;
const FALLBACK_TIMEOUT_MS = 20_000;
/** A model that timed out or is unavailable is skipped for this long (per server instance). */
const COOLDOWN_MS = 5 * 60_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Circuit breaker shared by all requests on this instance: model -> time it may be tried again. */
const cooldownUntil = new Map<string, number>();
const coolingDown = (model: string) => (cooldownUntil.get(model) ?? 0) > Date.now();

/** Gemini adapter for the LanguageModel port (function calling + JSON mode). */
export class GeminiLanguageModel implements LanguageModel {
  private readonly client: GoogleGenAI;

  constructor(
    apiKey: string,
    private readonly model: string,
    /** Used once when the primary model is still overloaded after retries. */
    private readonly fallbackModel?: string,
  ) {
    // v1beta serves the "-latest" model aliases (v1 does not).
    this.client = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
  }

  /**
   * generateContent with a per-call timeout and retry + backoff on transient errors (429/500/503).
   * A slow (504/timeout) or unavailable (404) model is not retried: we switch to the fallback model
   * and skip the failing one for COOLDOWN_MS, so later requests don't wait on it again.
   */
  private async generate(request: Omit<GenerateContentParameters, "model">): Promise<GenerateContentResponse> {
    const fallback = this.fallbackModel && this.fallbackModel !== this.model ? this.fallbackModel : undefined;
    const primaryUsable = !fallback || !coolingDown(this.model);
    const attempts: { model: string; delay: number; timeout: number }[] = [
      ...(primaryUsable
        ? [0, ...RETRY_DELAYS_MS].map((delay) => ({ model: this.model, delay, timeout: fallback ? PRIMARY_TIMEOUT_MS : FALLBACK_TIMEOUT_MS }))
        : []),
      ...(fallback ? [{ model: fallback, delay: 0, timeout: FALLBACK_TIMEOUT_MS }] : []),
    ];
    let lastError: unknown;
    let skipPrimary = false;
    for (const [i, attempt] of attempts.entries()) {
      if (skipPrimary && attempt.model === this.model) continue;
      if (attempt.delay) await sleep(attempt.delay);
      try {
        return await this.client.models.generateContent({
          ...request,
          model: attempt.model,
          config: { ...request.config, httpOptions: { ...request.config?.httpOptions, timeout: attempt.timeout } },
        });
      } catch (error) {
        lastError = error;
        if (isModelUnavailableError(error) || isSlowModelError(error)) {
          log.warn("Gemini model unavailable or too slow, switching model", { model: attempt.model, error: String(error).slice(0, 200) });
          cooldownUntil.set(attempt.model, Date.now() + COOLDOWN_MS);
          skipPrimary = true;
          continue;
        }
        if (!isTransientGeminiError(error)) throw error;
        log.warn("transient Gemini error, retrying", { model: attempt.model, attempt: i + 1, of: attempts.length });
      }
    }
    throw lastError;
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
        const response = await this.generate({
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
      const response = await this.generate({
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
    throw new ExternalServiceError("Gemini (GEMINI_API_KEY not configured)", undefined, { key: "aiNotConfigured" });
  }
  async generateJson(): Promise<never> {
    throw new ExternalServiceError("Gemini (GEMINI_API_KEY not configured)", undefined, { key: "aiNotConfigured" });
  }
}
