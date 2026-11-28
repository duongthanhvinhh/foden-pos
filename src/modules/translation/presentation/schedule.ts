import "server-only";
import { after } from "next/server";
import { revalidateApp } from "@/infrastructure/http/create-action";
import type { SyncRequest, TranslationService } from "../application/translation.service";
import { extractManualEdits } from "../domain/translation";

/**
 * Runs the translation of saved content after the response is sent (`after()`), so saving
 * stays instant and a slow or failing model call can never break the save. Hand-edited
 * translations from the form (`tr.*` inputs) are stored as manual; `retranslate` forces a fresh run.
 */
export function scheduleTranslation(
  translations: TranslationService,
  request: Omit<SyncRequest, "manualEdits" | "force">,
  raw: Record<string, unknown>,
  revalidate: readonly string[],
): void {
  const manualEdits = extractManualEdits(raw, Object.keys(request.sourceFields));
  const force = raw.retranslate === "on" || raw.retranslate === "true";
  after(async () => {
    const result = await translations.sync({ ...request, manualEdits, force });
    if (result.translated > 0 || Object.keys(manualEdits).length > 0) revalidateApp(revalidate);
  });
}
