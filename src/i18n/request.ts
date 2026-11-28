import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import en from "../messages/en.json";
import { routing } from "./routing";

type Messages = { [key: string]: string | Messages };

/** Deep-merges `override` onto `base` (missing keys keep the base value). */
function merge(base: Messages, override: Messages): Messages {
  const out: Messages = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const current = out[key];
    out[key] = typeof value === "object" && typeof current === "object" ? merge(current, value) : value;
  }
  return out;
}

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  // English is the source of truth: a key missing from vi.json shows the English text instead of
  // the raw key, so new UI strings only need to be added to en.json (`npm run i18n:translate`
  // fills vi.json afterwards).
  const messages = locale === "en" ? en : merge(en as Messages, (await import(`../messages/${locale}.json`)).default as Messages);
  return { locale, messages, timeZone: "Asia/Ho_Chi_Minh" };
});
