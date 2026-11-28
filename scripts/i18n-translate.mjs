#!/usr/bin/env node
// Fills keys missing from src/messages/vi.json by machine-translating them from en.json with Gemini.
// Usage: npm run i18n:translate            (translate missing keys)
//        npm run i18n:translate -- --check (exit 1 if keys are missing; for CI)
// Reads GEMINI_API_KEY / GEMINI_MODEL from the environment or .env.local. Review the diff before committing.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url);
const enPath = new URL("src/messages/en.json", root);
const viPath = new URL("src/messages/vi.json", root);

const flatten = (obj, prefix = "") =>
  Object.entries(obj).flatMap(([k, v]) => (typeof v === "object" ? flatten(v, `${prefix}${k}.`) : [[`${prefix}${k}`, v]]));
const setPath = (obj, path, value) => {
  const keys = path.split(".");
  let node = obj;
  for (const k of keys.slice(0, -1)) node = node[k] ??= {};
  node[keys.at(-1)] = value;
};
/** Re-orders `target` to follow the key order of `reference` (stable, readable diffs). */
const ordered = (reference, target) =>
  Object.fromEntries(
    Object.keys(reference)
      .filter((k) => k in target)
      .map((k) => [k, typeof reference[k] === "object" ? ordered(reference[k], target[k]) : target[k]]),
  );

const en = JSON.parse(readFileSync(enPath, "utf8"));
const vi = JSON.parse(readFileSync(viPath, "utf8"));
const have = new Set(flatten(vi).map(([k]) => k));
const missing = flatten(en).filter(([k]) => !have.has(k));

if (missing.length === 0) {
  console.log("vi.json is complete.");
  process.exit(0);
}
if (process.argv.includes("--check")) {
  console.error(`vi.json is missing ${missing.length} key(s):\n  ${missing.map(([k]) => k).join("\n  ")}`);
  process.exit(1);
}

const envFile = new URL(".env.local", root);
const fileEnv = existsSync(envFile)
  ? Object.fromEntries(readFileSync(envFile, "utf8").split("\n").filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]))
  : {};
const apiKey = process.env.GEMINI_API_KEY || fileEnv.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || fileEnv.GEMINI_MODEL || "gemini-2.5-flash";
if (!apiKey || /^<.*>$/.test(apiKey)) {
  console.error("GEMINI_API_KEY is not set (environment or .env.local).");
  process.exit(1);
}

const input = Object.fromEntries(missing);
const prompt = [
  "Translate these UI strings of a personal website/dashboard from English to natural Vietnamese.",
  "Keep ICU placeholders such as {count} or {language} exactly as they are. Keep product names (IELTS, HSK, Gemini) unchanged.",
  "Return a JSON object with exactly the same keys.",
  JSON.stringify(input),
].join("\n");

const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
  method: "POST",
  headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
  body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.3 } }),
});
if (!res.ok) {
  console.error(`Gemini request failed: ${res.status} ${await res.text()}`);
  process.exit(1);
}
const body = await res.json();
const translated = JSON.parse(body.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}");

let added = 0;
for (const [key] of missing) {
  if (typeof translated[key] === "string" && translated[key].trim()) {
    setPath(vi, key, translated[key].trim());
    added += 1;
  }
}
writeFileSync(viPath, `${JSON.stringify(ordered(en, vi), null, 2)}\n`);
console.log(`Added ${added}/${missing.length} Vietnamese strings. Review the diff before committing.`);
