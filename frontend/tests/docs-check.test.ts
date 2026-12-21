import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { balance } from "@shared/balance";
import { checkDocs, checkRepo, findRules, indexLinks, MAX_LINES } from "../../scripts/check-docs.mjs";

// The docs rules in CLAUDE.md ("Where things are written"): every reference doc is in
// docs/INDEX.md, no doc is over MAX_LINES lines, rule IDs are unique, rules are cited by tests.

const doc = (path: string, text: string) => ({ path, text });
const index = "| [design/fishing.md](design/fishing.md) | FISH |\n[home](https://example.com)";

describe("findRules", () => {
  it("finds rule lines and the (device) and (manual) tags", () => {
    const text = [
      "- **FISH-1** Costs energy.",
      "  - **FISH-2** (device) Feels right on the phone.",
      "Not a rule: **FISH-3** in a sentence.",
      "- **FISH-4** (manual) Done by hand when releasing.",
    ].join("\n");
    expect(findRules(text)).toEqual([
      { id: "FISH-1", untestable: false },
      { id: "FISH-2", untestable: true },
      { id: "FISH-4", untestable: true },
    ]);
  });
});

describe("indexLinks", () => {
  it("keeps relative links, drops web links and anchors", () => {
    expect(indexLinks("[a](ux/art.md#top) [b](https://x.dev) [c](tech/deploy.md)")).toEqual([
      "ux/art.md",
      "tech/deploy.md",
    ]);
  });
});

describe("checkDocs", () => {
  const base = { indexText: index, exists: () => true, testText: "it('FISH-1: costs energy')" };

  it("passes a listed doc whose rules have tests", () => {
    expect(checkDocs({ ...base, docs: [doc("design/fishing.md", "- **FISH-1** a")] })).toEqual({
      problems: [],
      untested: [],
    });
  });

  it("flags a doc missing from the index and a link to nothing", () => {
    const { problems } = checkDocs({
      ...base,
      exists: (l) => l !== "design/fishing.md",
      docs: [doc("design/mining.md", "")],
    });
    expect(problems).toEqual([
      "design/mining.md is not listed in docs/INDEX.md",
      "docs/INDEX.md links to design/fishing.md, which doesn't exist",
    ]);
  });

  it("flags a doc over the line limit", () => {
    const long = Array.from({ length: MAX_LINES + 1 }, () => "x").join("\n");
    expect(checkDocs({ ...base, docs: [doc("design/fishing.md", long)] }).problems).toEqual([
      `design/fishing.md has ${MAX_LINES + 1} lines (max ${MAX_LINES}): split it`,
    ]);
  });

  it("flags a rule ID used twice", () => {
    const { problems } = checkDocs({
      ...base,
      indexText: index + " [m](design/mining.md)",
      docs: [doc("design/fishing.md", "- **FISH-1** a"), doc("design/mining.md", "- **FISH-1** b")],
    });
    expect(problems).toEqual(["FISH-1 is in both design/fishing.md and design/mining.md"]);
  });

  it("lists rules no test cites, skips (device) and (manual) rules, and doesn't count FISH-10 as FISH-1", () => {
    const { untested } = checkDocs({
      ...base,
      testText: "FISH-10",
      docs: [doc("design/fishing.md", "- **FISH-1** a\n- **FISH-2** (device) b\n- **FISH-3** (manual) d\n- **FISH-10** c")],
    });
    expect(untested).toEqual(["FISH-1 (design/fishing.md)"]);
  });
});

describe("this repo's docs", () => {
  const result = checkRepo(join(__dirname, "..", ".."));
  it("are all indexed, under the size limit, with unique rule IDs", () => {
    expect(result.problems).toEqual([]);
  });
  it("every rule not tagged (device) or (manual) is cited by a test", () => {
    expect(result.untested).toEqual([]);
  });
});

describe("docs name only numbers that exist", () => {
  it("every balance.x.y in a reference doc is a number in balance.ts", () => {
    const docs = join(__dirname, "..", "..", "docs");
    const missing: string[] = [];
    for (const folder of ["design", "ux", "tech"]) {
      for (const name of readdirSync(join(docs, folder)).filter((f) => f.endsWith(".md"))) {
        const text = readFileSync(join(docs, folder, name), "utf8");
        for (const [ref] of text.matchAll(/balance(?:\.[A-Za-z0-9_]+)+/g)) {
          if (ref === "balance.ts") continue; // the file's name, not a number
          let value: unknown = balance;
          for (const key of ref.split(".").slice(1)) value = (value as Record<string, unknown> | undefined)?.[key];
          if (value === undefined) missing.push(`${folder}/${name}: ${ref}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
