#!/usr/bin/env node
/**
 * Finds user-visible text that is hard-coded instead of coming from next-intl messages.
 *
 * Flags, in src/**\/*.tsx and presentation/*.ts:
 *  - JSX text containing letters (e.g. <p>Save</p>)
 *  - string literals in visible JSX props (label, title, placeholder, hint, aria-label, alt, ...)
 *  - string literals in object properties with those names (field configs, select options)
 *  - string literals passed to toast.*()
 *
 * A line can opt out with a trailing comment `// i18n-ignore: <reason>` (e.g. language names,
 * brand names, emoji). Usage: node scripts/check-i18n.mjs [--json]
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";

const root = new URL("..", import.meta.url).pathname;
const VISIBLE_PROPS = new Set(["label", "title", "placeholder", "hint", "aria-label", "alt", "description", "emptyText", "unit", "subtitle", "caption"]);
const LETTERS = /\p{L}{2,}/u;

function files(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...files(p));
    else if (/\.tsx$/.test(name) || (/\.ts$/.test(name) && /presentation|components|app\//.test(p) && !/\.test\.ts$|\.d\.ts$/.test(name))) out.push(p);
  }
  return out;
}

const findings = [];
for (const file of files(join(root, "src"))) {
  const text = readFileSync(file, "utf8");
  const lines = text.split("\n");
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const report = (node, value, kind) => {
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart());
    if (/i18n-ignore/.test(lines[line] ?? "") || /i18n-ignore/.test(lines[line - 1] ?? "")) return;
    if (!LETTERS.test(value)) return;
    findings.push({ file: relative(root, file), line: line + 1, kind, value: value.trim().slice(0, 80) });
  };
  const literal = (n) => (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) ? n.text : ts.isTemplateExpression(n) ? n.head.text + n.templateSpans.map((s) => s.literal.text).join(" ") : null);

  const visit = (node) => {
    if (ts.isJsxText(node)) report(node, node.text, "jsx-text");
    else if (ts.isJsxAttribute(node) && VISIBLE_PROPS.has(node.name.getText(sf)) && node.initializer) {
      const init = node.initializer;
      const value = ts.isStringLiteral(init) ? init.text : ts.isJsxExpression(init) && init.expression ? literal(init.expression) : null;
      if (value !== null) report(node, value, `prop:${node.name.getText(sf)}`);
    } else if (ts.isPropertyAssignment(node) && VISIBLE_PROPS.has(node.name.getText(sf).replace(/["']/g, "")) && !ts.isIdentifier(node.initializer)) {
      const value = literal(node.initializer);
      if (value !== null) report(node, value, `field:${node.name.getText(sf)}`);
    } else if (ts.isPropertyAssignment(node) && node.name.getText(sf) === "label" && ts.isIdentifier(node.initializer) && ts.isObjectLiteralExpression(node.parent)) {
      // { value: k, label: k }: the raw enum value is shown to the user.
      const valueProp = node.parent.properties.find((p) => p.name?.getText(sf) === "value");
      const same = valueProp && ((ts.isShorthandPropertyAssignment(valueProp) && valueProp.name.text === node.initializer.text) || (ts.isPropertyAssignment(valueProp) && valueProp.initializer.getText(sf) === node.initializer.text));
      if (same) report(node, `label = raw value (${node.initializer.text})`, "raw-enum");
    } else if (ts.isJsxExpression(node) && node.expression && ts.isJsxElement(node.parent) && (ts.isStringLiteral(node.expression) || ts.isTemplateExpression(node.expression) || ts.isNoSubstitutionTemplateLiteral(node.expression))) {
      report(node, literal(node.expression) ?? "", "jsx-expr");
    } else if (ts.isCallExpression(node) && /^toast(\.\w+)?$/.test(node.expression.getText(sf)) && node.arguments[0]) {
      const value = literal(node.arguments[0]);
      if (value !== null) report(node, value, "toast");
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

if (process.argv.includes("--json")) console.log(JSON.stringify(findings, null, 2));
else {
  for (const f of findings) console.log(`${f.file}:${f.line}  [${f.kind}]  ${f.value}`);
  console.log(`\n${findings.length} hard-coded string(s)`);
}
process.exitCode = findings.length > 0 ? 1 : 0;
