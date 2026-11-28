import "server-only";
import { z } from "zod";
import type { LanguageModel } from "@/modules/ai/domain/ai";
import type { ContentLocale, Translator } from "@/modules/translation/domain/translation";

const languageName: Record<ContentLocale, string> = { en: "English", vi: "Vietnamese" };

const SYSTEM = [
  "You are a professional English-Vietnamese translator for the personal website of a Vietnamese software engineer.",
  "Translate naturally and idiomatically, keeping the meaning, tone and level of formality of the original.",
  "Do NOT translate: code (anything inside <code> or <pre>), URLs, e-mail addresses, people's names, product, framework, company, school and exam names (e.g. Next.js, Supabase, Gemini, IELTS, HSK, TOEIC), or emoji.",
  "Common IT terms that Vietnamese engineers normally say in English (e.g. framework, deploy, backend, AI) may stay in English when that reads more naturally.",
  "For values marked as HTML: keep every tag, attribute and the document structure exactly as given and translate only the human-readable text between tags.",
  "Return a JSON object with exactly the same keys as the input. Never add commentary.",
].join("\n");

/** Translator port implemented on top of the LanguageModel port (Gemini JSON mode). */
export class LlmTranslator implements Translator {
  constructor(private readonly model: LanguageModel) {}

  async translate({ texts, from, to, htmlKeys }: { texts: Record<string, string>; from: ContentLocale; to: ContentLocale; htmlKeys: readonly string[] }) {
    const keys = Object.keys(texts);
    if (keys.length === 0) return {};
    const schema = z.object(Object.fromEntries(keys.map((k) => [k, z.string()]))) as z.ZodType<Record<string, string>>;
    const jsonSchema = {
      type: "object",
      properties: Object.fromEntries(keys.map((k) => [k, { type: "string" }])),
      required: keys,
    };
    const prompt = [
      `Translate every value from ${languageName[from]} to ${languageName[to]}.`,
      htmlKeys.length ? `These keys contain HTML: ${htmlKeys.join(", ")}.` : "All values are plain text.",
      "INPUT:",
      JSON.stringify(texts),
    ].join("\n");
    return this.model.generateJson({ system: SYSTEM, prompt, schema, jsonSchema });
  }
}
