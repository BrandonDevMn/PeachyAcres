import type { Context } from "hono";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { apiError } from "../http/errors";
import type { ItemId } from "../shared/items";
import { enchanted } from "../shared/magic";
import { TOOL_KINDS, type OwnedTool, type Tool, type ToolKind, type ToolPick, type WornTool, ofKind, ownedTools, pickOne, toolInfo, toolsOf } from "../shared/tools";
import type { ErrorCode, ToolsAfter } from "../shared/types";

// Tools in use and their wear, docs/design/skills.md (SKILL-11 to SKILL-14). The inventory holds how
// many of each tier there are; `tools` holds the ones that have been used, and `tool_picks` which one
// is in use. A tool gets its own row the first time it is used.

const TOOL_IDS = JSON.stringify(TOOL_KINDS.flatMap((kind) => toolsOf(kind).map((t) => t.itemId)));

/** Every tool a farm owns. */
export async function toolsNow(c: Context<AuthEnv>, farmId: string): Promise<OwnedTool[]> {
  const [items, worn, picks] = await c.env.DB.batch([
    c.env.DB.prepare("select item_id as itemId, quantity from inventory where farm_id = ?1 and item_id in (select value from json_each(?2))").bind(farmId, TOOL_IDS),
    c.env.DB.prepare("select id, item_id as itemId, uses_left as usesLeft, rune from tools where farm_id = ? order by uses_left, id").bind(farmId),
    c.env.DB.prepare("select kind, item_id as itemId, tool_id as toolId from tool_picks where farm_id = ?").bind(farmId),
  ]);
  return ownedTools(items!.results as { itemId: string; quantity: number }[], worn!.results as WornTool[], picks!.results as ToolPick[]);
}

/** The tool in use: its tier, its own id and how many uses it has left. */
export interface HeldTool extends Tool {
  id: string;
  usesLeft: number;
}

/**
 * SKILL-13: the tool of a kind in use, with a row of its own from now on; "none_picked" when they own
 * some but none is in use; null with none.
 */
export async function toolInUse(c: Context<AuthEnv>, farmId: string, kind: ToolKind): Promise<HeldTool | "none_picked" | null> {
  const find = async (): Promise<OwnedTool | "none_picked" | null> => {
    const mine = ofKind(kind, await toolsNow(c, farmId));
    return mine.length ? (mine.find((t) => t.inUse) ?? "none_picked") : null;
  };
  let used = await find();
  if (used && used !== "none_picked" && used.id === null) {
    const id = crypto.randomUUID();
    // Two actions at once: the second sees the first's row picked and adds none.
    await c.env.DB.batch([
      c.env.DB.prepare(
        `insert into tools (id, farm_id, item_id, uses_left) select ?1, ?2, ?3, ?4
           where (select quantity from inventory where farm_id = ?2 and item_id = ?3) > (select count(*) from tools where farm_id = ?2 and item_id = ?3)
             and not exists (select 1 from tool_picks p join tools t on t.id = p.tool_id where p.farm_id = ?2 and p.kind = ?5)`,
      ).bind(id, farmId, used.itemId, used.usesLeft, kind),
      c.env.DB.prepare(
        `insert into tool_picks (farm_id, kind, item_id, tool_id) select farm_id, ?2, item_id, id from tools where id = ?1
         on conflict (farm_id, kind) do update set item_id = excluded.item_id, tool_id = excluded.tool_id`,
      ).bind(id, kind),
    ]);
    used = await find();
  }
  if (!used || used === "none_picked") return used;
  return { ...enchanted(used.itemId, used.rune)!, id: used.id!, usesLeft: used.usesLeft };
}

/** The tool in use, or the refusal: no tool of the kind, or some with none picked. */
export async function needTool(c: Context<AuthEnv>, farmId: string, kind: ToolKind, code: ErrorCode, message: string): Promise<HeldTool | Response> {
  const held = await toolInUse(c, farmId, kind);
  if (!held) return apiError(c, 409, code, message);
  return held === "none_picked" ? apiError(c, 409, "no_tool_picked", pickOne(kind)) : held;
}

/** SKILL-18: `n` uses are there while more is left than all but the last take: the last may take what remains. */
const enough = (held: HeldTool, n: number): string => `> ${(n - 1) * held.wear}`;
/** SQL: this tool still has this many uses. Put it in the condition the whole action hangs on. */
export const hasUses = (held: HeldTool, n = 1): string => `(select uses_left from tools where id = '${held.id}') ${enough(held, n)}`;

/** SKILL-11: takes `n` uses, only if `when` holds (?1 is the farm, ?2 onwards are `binds`). `mark` can be checked by later statements. */
export const wear = (c: Context<AuthEnv>, farmId: string, held: HeldTool, n: number, when: string, ...binds: unknown[]) =>
  c.env.DB.prepare(`update tools set uses_left = max(0, uses_left - ${n * held.wear}) where id = '${held.id}' and farm_id = ?1 and uses_left ${enough(held, n)} and ${when}`).bind(farmId, ...binds);

/** The same, first in a batch: it leaves this request's mark, which the rest of the batch checks (`worn`). */
export const wearFirstBy = (c: Context<AuthEnv>, farmId: string, held: HeldTool, n: number, mark: string, when: string, ...binds: unknown[]) =>
  c.env.DB.prepare(`update tools set uses_left = max(0, uses_left - ${n * held.wear}), wear_mark = ?2 where id = '${held.id}' and farm_id = ?1 and uses_left ${enough(held, n)} and ${when}`).bind(farmId, mark, ...binds);
export const wearFirst = (c: Context<AuthEnv>, farmId: string, held: HeldTool, mark: string, when: string, ...binds: unknown[]) => wearFirstBy(c, farmId, held, 1, mark, when, ...binds);
export const worn = (held: HeldTool, markParam: string): string => `exists (select 1 from tools where id = '${held.id}' and wear_mark = ${markParam})`;

/** SKILL-12: last in the batch. With no uses left the tool leaves the Bag, and nothing is in use. */
export function breakIfSpent(c: Context<AuthEnv>, farmId: string, held: HeldTool): D1PreparedStatement[] {
  const spent = "exists (select 1 from tools where id = ?2 and farm_id = ?1 and uses_left <= 0)";
  const bind = (sql: string, ...more: unknown[]) => c.env.DB.prepare(sql).bind(farmId, held.id, ...more);
  return [
    // Deleted before subtracting, so the last one's row goes and no other stack is touched.
    bind(`delete from inventory where farm_id = ?1 and item_id = ?3 and quantity = 1 and ${spent}`, held.itemId),
    bind(`update inventory set quantity = quantity - 1 where farm_id = ?1 and item_id = ?3 and quantity > 1 and ${spent}`, held.itemId),
    bind(`update tool_picks set item_id = null, tool_id = null where farm_id = ?1 and tool_id = ?2 and ${spent}`),
    bind("delete from tools where id = ?2 and farm_id = ?1 and uses_left <= 0"),
  ];
}

/** What an action's answer says about the tools after it, and the one it broke. */
export async function toolsAfter(c: Context<AuthEnv>, farmId: string, ...held: (HeldTool | null | undefined)[]): Promise<ToolsAfter> {
  const tools = await toolsNow(c, farmId);
  const [broke, brokeToo] = held.filter((h) => h && !tools.some((t) => t.id === h.id)).map((h) => h!.itemId);
  return { tools, ...(broke ? { broke } : {}), ...(brokeToo ? { brokeToo } : {}) };
}

/** SKILL-13: a tool just added is put in use when it's the only kind they have (`n` of it came). */
export async function pickIfFirst(c: Context<AuthEnv>, farmId: string, itemId: ItemId | string, n = 1): Promise<void> {
  const tool = toolInfo(itemId);
  if (!tool) return;
  const kinds = JSON.stringify(toolsOf(tool.kind).map((t) => t.itemId));
  await c.env.DB.prepare(
    `insert into tool_picks (farm_id, kind, item_id, tool_id)
       select ?1, ?2, ?3, (select id from tools where farm_id = ?1 and item_id = ?3 limit 1)
        where (select sum(quantity) from inventory where farm_id = ?1 and item_id in (select value from json_each(?4))) = ?5
     on conflict (farm_id, kind) do update set item_id = excluded.item_id, tool_id = excluded.tool_id`,
  )
    .bind(farmId, tool.kind, itemId, kinds, n)
    .run();
}

/**
 * One tool leaves the Bag for good, thrown away (ITEM-7) or sold (TOWN-11), and is no longer in use. `pays` says what the shop gives for it. A
 * null id is a new one. False when it isn't there: every statement checks it before its row goes, so it can't go twice.
 */
export async function dropTool(c: Context<AuthEnv>, farmId: string, tool: Tool, toolId: string | null, pays?: (owned: OwnedTool) => number): Promise<boolean> {
  const these = (await toolsNow(c, farmId)).filter((t) => t.itemId === tool.itemId && t.id === toolId);
  if (!these[0]) return false;
  // Of several new ones, another just like it stays in use.
  const lastInUse = these.some((t) => t.inUse) && these.reduce((sum, t) => sum + t.count, 0) === 1;
  // This very tool is still there or, for a new one, a new one is.
  const there = toolId
    ? "exists (select 1 from tools where id = ?3 and farm_id = ?1 and item_id = ?2)"
    : "?3 is null and (select sum(quantity) from inventory where farm_id = ?1 and item_id = ?2) > (select count(*) from tools where farm_id = ?1 and item_id = ?2)";
  const step = (sql: string) => c.env.DB.prepare(sql).bind(farmId, tool.itemId, toolId);
  const first = [
    ...(pays
      ? [step(`insert into inventory (farm_id, item_id, quantity) select ?1, 'gold', ${pays(these[0])} where ${there} on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`)]
      : []),
    ...(lastInUse
      ? [
          step(`insert into tool_picks (farm_id, kind, item_id, tool_id) select ?1, '${tool.kind}', null, null where ${there}
                on conflict (farm_id, kind) do update set item_id = null, tool_id = null`),
        ]
      : []),
  ];
  const results = await c.env.DB.batch([
    ...first,
    // One statement for the stack's last one and one for the rest: only one of them can match (deleted before subtracting).
    step(`delete from inventory where farm_id = ?1 and item_id = ?2 and quantity = 1 and ${there}`),
    step(`update inventory set quantity = quantity - 1 where farm_id = ?1 and item_id = ?2 and quantity > 1 and ${there}`),
    step("delete from tools where id = ?3 and farm_id = ?1 and item_id = ?2"),
  ]);
  return results[first.length]!.meta.changes + results[first.length + 1]!.meta.changes > 0;
}

export function toolRoutes() {
  const routes = new Hono<AuthEnv>();

  // SKILL-13: put a tool they own in use.
  routes.post("/picks", async (c) => {
    const input = (await c.req.json().catch(() => null)) as { itemId?: unknown; toolId?: unknown } | null;
    const tool = typeof input?.itemId === "string" ? toolInfo(input.itemId) : null;
    const toolId = input?.toolId ?? null;
    if (!tool || (toolId !== null && typeof toolId !== "string")) return apiError(c, 400, "bad_request", "No such tool");
    const farmId = c.get("farmId");
    const mine = (await toolsNow(c, farmId)).some((t) => t.itemId === tool.itemId && t.id === toolId);
    if (!mine) return apiError(c, 404, "not_found", "You don't have that tool.");
    await c.env.DB.prepare(
      `insert into tool_picks (farm_id, kind, item_id, tool_id) values (?, ?, ?, ?)
       on conflict (farm_id, kind) do update set item_id = excluded.item_id, tool_id = excluded.tool_id`,
    )
      .bind(farmId, tool.kind, tool.itemId, toolId)
      .run();
    return c.json(await toolsAfter(c, farmId));
  });

  return routes;
}
