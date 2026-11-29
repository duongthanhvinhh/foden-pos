import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import en from "../messages/en.json";
import vi from "../messages/vi.json";
import { issueMessage, type MessageLookup } from "@/infrastructure/http/issue-message";

type Tree = { [key: string]: string | Tree };
const flatten = (tree: Tree, prefix = ""): Record<string, string> =>
  Object.fromEntries(
    Object.entries(tree).flatMap(([k, v]) => (typeof v === "string" ? [[`${prefix}${k}`, v]] : Object.entries(flatten(v, `${prefix}${k}.`)))),
  );
const EN = flatten(en as Tree);
const VI = flatten(vi as Tree);
/** ICU argument names, ignoring plural/select branch bodies such as `one {day}`. */
const placeholders = (s: string) => [...new Set([...s.matchAll(/(?<!(?:zero|one|two|few|many|other|=\d+)\s*)\{(\w+)\s*[,}]/g)].map((m) => m[1]))].sort();

const root = join(__dirname, "..", "..");
const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? sources(p) : /\.tsx?$/.test(name) && !/\.test\.ts$/.test(name) ? [p] : [];
  });
const read = (paths: string[]) => paths.map((p) => readFileSync(p, "utf8")).join("\n");
const code = read(sources(join(root, "src")));
/** Domain + core: where validation messages (as keys) are defined. */
const rules = read(sources(join(root, "src")).filter((p) => /[\\/](domain|core)[\\/]/.test(p)));

describe("messages", () => {
  it("every English key has a Vietnamese translation (vi otherwise silently shows English)", () => {
    expect(Object.keys(EN).filter((k) => !(k in VI))).toEqual([]);
  });

  it("has no Vietnamese keys that English lacks", () => {
    expect(Object.keys(VI).filter((k) => !(k in EN))).toEqual([]);
  });

  it("uses the same placeholders in both languages", () => {
    const mismatched = Object.keys(EN).filter((k) => k in VI && placeholders(EN[k]!).join() !== placeholders(VI[k]!).join());
    expect(mismatched).toEqual([]);
  });

  it("has a message for every error key the code throws", () => {
    const keys = [...code.matchAll(/text: \{ key: "(\w+)"|, \{ key: "(\w+)" \}/g)].map((m) => m[1] ?? m[2]);
    const defaults = ["validation", "notFound", "unauthorized", "forbidden", "conflict", "rateLimited", "infrastructure", "external", "unexpected"];
    expect([...new Set([...keys, ...defaults])].filter((k) => !(`errors.${k}` in EN))).toEqual([]);
  });

  it("has a message for every custom validation key", () => {
    const keys = [...rules.matchAll(/message: "([a-z][A-Za-z]+)"|\.refine\(\w+, "([a-z][A-Za-z]+)"\)|] = \["([a-z][A-Za-z]+)"\]/g)].map((m) => m[1] ?? m[2] ?? m[3]);
    expect(keys.length).toBeGreaterThan(5);
    expect([...new Set(keys)].filter((k) => !(`validation.${k}` in EN))).toEqual([]);
  });
});

describe("validation messages", () => {
  const t = Object.assign((key: string, values?: Record<string, unknown>) => `${key}${values ? JSON.stringify(values) : ""}`, {
    has: (key: string) => `validation.${key}` in EN,
  }) as MessageLookup;
  const first = (schema: z.ZodTypeAny, value: unknown) => issueMessage(schema.safeParse(value).error!.issues[0]!, t);

  it("maps zod issues to message keys", () => {
    expect(first(z.string(), undefined)).toBe("required");
    expect(first(z.string().min(1), "")).toBe("required");
    expect(first(z.string().min(10), "short")).toBe('minChars{"min":10}');
    expect(first(z.string().max(3), "long text")).toBe('maxChars{"max":3}');
    expect(first(z.number().max(100), 140)).toBe('maxValue{"max":100}');
    expect(first(z.string().url(), "nope")).toBe("invalidUrl");
    expect(first(z.enum(["a", "b"]), "c")).toBe("invalidOption");
  });

  it("looks up custom messages as keys and never shows unknown English text", () => {
    expect(first(z.string().refine(() => false, "endAfterStart"), "x")).toBe("endAfterStart");
    expect(first(z.string().refine(() => false, "Some English sentence"), "x")).toBe("invalid");
  });
});

describe("hard-coded UI text", () => {
  it("scripts/check-i18n.mjs finds none", () => {
    const run = () => execFileSync(process.execPath, [join(root, "scripts/check-i18n.mjs")], { encoding: "utf8" });
    expect(run).not.toThrow();
  });
});
