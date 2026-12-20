#!/usr/bin/env node
// Checks the reference docs (docs/design, docs/ux, docs/tech), as CLAUDE.md describes:
// every doc is in docs/INDEX.md, every index link exists, no doc is over MAX_LINES lines,
// no rule ID is used twice, and (reported, or failing with --strict) every rule not tagged
// (device) or (manual) is cited by at least one test.
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const MAX_LINES = 300;
export const REF_FOLDERS = ["design", "ux", "tech"];
const RULE_LINE = /^\s*- \*\*([A-Z]+-\d+)\*\*(\s+\((?:device|manual)\))?/;

/** Every rule in a doc: `- **FISH-3** …`, with `(device)` or `(manual)` right after the ID. */
export function findRules(text) {
  const rules = [];
  for (const line of text.split("\n")) {
    const m = RULE_LINE.exec(line);
    if (m) rules.push({ id: m[1], untestable: Boolean(m[2]) });
  }
  return rules;
}

/** Relative links in the index (`](ux/art.md)`), without anchors. */
export function indexLinks(indexText) {
  return [...indexText.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)]
    .map((m) => m[1])
    .filter((link) => !/^[a-z]+:/.test(link));
}

/**
 * docs: [{ path (relative to docs/), text }]. Returns a list of problems (strings);
 * `untested` is reported separately so it can be a warning.
 */
export function checkDocs({ docs, indexText, exists, testText }) {
  const problems = [];
  const links = new Set(indexLinks(indexText));
  for (const doc of docs) {
    if (!links.has(doc.path)) problems.push(`${doc.path} is not listed in docs/INDEX.md`);
    const lines = doc.text.split("\n").length;
    if (lines > MAX_LINES) problems.push(`${doc.path} has ${lines} lines (max ${MAX_LINES}): split it`);
  }
  for (const link of links) {
    if (!exists(link)) problems.push(`docs/INDEX.md links to ${link}, which doesn't exist`);
  }
  const seen = new Map();
  const untested = [];
  for (const doc of docs) {
    for (const rule of findRules(doc.text)) {
      if (seen.has(rule.id)) problems.push(`${rule.id} is in both ${seen.get(rule.id)} and ${doc.path}`);
      else seen.set(rule.id, doc.path);
      if (!rule.untestable && !new RegExp(`\\b${rule.id}\\b`).test(testText)) untested.push(`${rule.id} (${doc.path})`);
    }
  }
  return { problems, untested };
}

function walk(dir, ext) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return name === "node_modules" ? [] : walk(p, ext);
    return ext.some((e) => p.endsWith(e)) ? [p] : [];
  });
}

/** Reads the repo at `root` and checks it. */
export function checkRepo(root) {
  const docsDir = join(root, "docs");
  const docs = REF_FOLDERS.flatMap((f) => walk(join(docsDir, f), [".md"])).map((p) => ({
    path: relative(docsDir, p).split("\\").join("/"),
    text: readFileSync(p, "utf8"),
  }));
  const indexText = readFileSync(join(docsDir, "INDEX.md"), "utf8");
  const testText = ["frontend/tests", "backend/tests"]
    .flatMap((d) => walk(join(root, d), [".ts", ".tsx"]))
    .map((p) => readFileSync(p, "utf8"))
    .join("\n");
  return checkDocs({ docs, indexText, exists: (link) => existsSync(join(docsDir, link)), testText });
}

/* c8 ignore start: the command-line wrapper */
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const strict = process.argv.includes("--strict");
  const { problems, untested } = checkRepo(root);
  for (const p of problems) console.log(`✗ ${p}`);
  if (untested.length) {
    console.log(`${strict ? "✗" : "!"} ${untested.length} rule(s) without a test:`);
    for (const u of untested) console.log(`  ${u}`);
  }
  if (!problems.length && !untested.length) console.log("✓ docs OK");
  process.exit(problems.length || (strict && untested.length) ? 1 : 0);
}
/* c8 ignore stop */
