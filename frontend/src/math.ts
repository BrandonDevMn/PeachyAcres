import { balance } from "@shared/balance";
import { chanceOf, findBonus, findsAt, harderBy, ranchingBonus } from "@shared/chance";
import { MONSTER_MOVES, MOVE_NAMES, hitChance, monsterStats } from "@shared/combat";
import { RARITIES, rarityOdds } from "@shared/fish";
import { itemName } from "@shared/items";
import { type Element, isWeakTo } from "@shared/magic";
import { stageName, stageNumber } from "@shared/stages";
import { type OwnedTool, type Tool, type ToolKind, TOOL_WORD, toolInfo } from "@shared/tools";
import type { DiceSkill, EnemyId, RealMonth, SkillId, StageAt, StageSkill } from "@shared/types";
import { runeName } from "./itemInfo";
import { inUse, ownInfo } from "./myTools";
import { RARITY_NAME } from "./rarity";
import { SKILL_NAME } from "./skills";

// The Math button's sums, docs/ux/math.md (MATH): the player's own numbers now, one line for each thing that changes them. Every total
// comes from the same function the server rolls with (@shared), never from adding up the lines here, so it can't say anything else.

/** One thing that changes a number, and by how much. */
export type Line = readonly [what: string, much: string];
export interface Sum {
  title: string;
  lines: Line[];
  total?: Line;
  /** Said under it. */
  note?: string;
}

const B = balance;
const n = (x: number) => x.toLocaleString("en-US");
const plus = (x: number, unit = "") => `${x < 0 ? "−" : "+"}${n(Math.abs(x))}${unit}`;
const BLESSED = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;

/** The tool of a kind in use: as it is plain, and with its rune. */
interface Using {
  plain: Tool;
  now: Tool;
  name: string;
  rune: string | null;
}
function using(kind: ToolKind, tools: readonly OwnedTool[] | null): Using | null {
  const tool = inUse(kind, tools);
  return tool && { plain: toolInfo(tool.itemId)!, now: ownInfo(tool), name: itemName(tool.itemId), rune: tool.rune ? runeName(tool.rune) : null };
}
/** A line only when it changes something. */
const when = (much: number, what: string, say: (x: number) => string): Line[] => (much ? [[what, say(much)]] : []);
const percent = (x: number) => plus(x, "%");
const none = (kind: ToolKind) => `You have no ${TOOL_WORD[kind].replace(/^an? /, "")} in use, so this counts without one.`;

/** SKILL-4: a skill's chance: the start, the level, the tool, its Luck, the month and the stage. */
export function chanceSum({ title, total, skill, level, tool, kind, month, at }: { title: string; total: string; skill: SkillId; level: number; tool: Using | null; kind: ToolKind; month?: RealMonth; at?: StageAt }): Sum {
  const gather = skill === "fishing" || skill === "mining" || skill === "foraging" ? (skill as StageSkill) : null;
  const blessing = !month ? 0 : gather ? findBonus(gather, month) : skill === "ranching" ? ranchingBonus(month) : 0;
  const harder = at ? harderBy(at) : 0;
  const points = (tool?.now.bonus ?? 0) + blessing - harder;
  const chance = chanceOf(level, points);
  const adds = B.skills.baseChance + level + points;
  return {
    title,
    lines: [
      ["Everyone starts with", `${B.skills.baseChance}%`],
      [`${SKILL_NAME[skill]} level ${n(level)}`, percent(level)],
      ...(tool ? ([[tool.name, percent(tool.plain.bonus)]] as Line[]) : []),
      ...when((tool?.now.bonus ?? 0) - (tool?.plain.bonus ?? 0), tool?.rune ?? "", percent),
      ...when(blessing, month ? `${BLESSED[month - 1]!}'s blessing` : "", percent),
      ...when(-harder, at ? `Stage ${stageName(stageNumber(at))}` : "", percent),
    ],
    total: [total, `${chance}%`],
    note:
      [
        adds > chance ? `It adds up to ${n(adds)}%, and never goes above ${B.skills.maxChance}%.` : adds < chance ? `It adds up to ${n(adds)}%, and never goes below ${B.stages.lowestChance}%.` : "",
        tool ? "" : none(kind),
      ]
        .filter(Boolean)
        .join(" ") || undefined,
  };
}

/** SKILL-16, SKILL-11, SKILL-2: what one use costs, wears and earns. */
export function costSum({ title, per, tool, kind, xp }: { title: string; per: string; tool: Using | null; kind: ToolKind; xp: number }): Sum {
  if (!tool) return { title, lines: [], note: `You need ${TOOL_WORD[kind]} in use.` };
  const { plain, now, name, rune } = tool;
  return {
    title,
    lines: [
      // What it is without the rune first, only when the rune changes it.
      ...(now.energyPerGo === plain.energyPerGo ? [] : ([[`Energy with ${/^[AEIOU]/.test(name) ? "an" : "a"} ${name}`, n(plain.energyPerGo)], [rune!, plus(now.energyPerGo - plain.energyPerGo)]] as Line[])),
      [`Energy ${per}`, n(now.energyPerGo)],
      ...(plain.lasting ? ([["It lasts", "Forever"]] as Line[]) : ([["Uses it takes from it", "1"], ["It lasts, when new", `${n(plain.durability)} uses`]] as Line[])),
      ...(now.durability === plain.durability ? [] : ([[rune!, `${n(now.durability)} uses`]] as Line[])),
      [`XP ${per}`, n(xp)],
      ...(now.xpTimes === 1 ? [] : ([[rune!, `×${now.xpTimes}`]] as Line[])),
    ],
    total: now.xpTimes === 1 ? undefined : [`XP ${per}, with ${rune!}`, n(xp * now.xpTimes)],
  };
}

/** GATHER-5: the stage's pool, with Fortune. */
function findsSum(gather: DiceSkill, at: StageAt, tool: Using | null): Sum {
  const plain = findsAt(gather, at).filter((f) => f.open);
  const fortune = tool?.now.fortune ?? 0;
  const now = findsAt(gather, at, fortune);
  const changed = plain.length > 1 && fortune > 0;
  return {
    title: "When you find something",
    lines: plain.map((f): Line => {
      const share = now.find((x) => x.itemId === f.itemId)!.percent;
      return [itemName(f.itemId), share === f.percent ? `${f.percent}%` : `${f.percent}% → ${share}%`];
    }),
    note: `You find one of these.${changed ? ` Your ${tool!.rune} moves points from ${itemName(plain[0]!.itemId)} to the others.` : ""}`,
  };
}

/** FISH-3, FISH-4. */
function raritySum(tool: Using | null): Sum {
  const plain = rarityOdds();
  const now = rarityOdds(tool?.now.rareTimes ?? 1);
  return {
    title: "When something bites",
    lines: RARITIES.map((r): Line => [RARITY_NAME[r], now[r] === plain[r] ? `${plain[r]}%` : `${plain[r]}% → ${now[r]}%`]),
    note: tool && tool.now.rareTimes !== 1 ? `Your ${tool.rune} makes Rare and better ${tool.now.rareTimes} times as likely.` : "The same for everyone, but for a Fortune rune.",
  };
}

export interface GatherMath {
  skill: StageSkill;
  level: number;
  month?: RealMonth;
  /** The stage being played; none at the pond. */
  at?: StageAt;
  tools: readonly OwnedTool[] | null;
}
const GATHER = { fishing: { kind: "fishing-pole", go: "cast" }, mining: { kind: "pickaxe", go: "swing" }, foraging: { kind: "axe", go: "go" } } as const;
export function gatherMath({ skill, level, month, at, tools }: GatherMath): Sum[] {
  const { kind, go } = GATHER[skill];
  const tool = using(kind, tools);
  return [
    chanceSum({ title: skill === "fishing" ? "A bite" : "Finding something", total: "Your chance", skill, level, tool, kind, month, at }),
    ...(skill === "fishing" ? [raritySum(tool)] : at ? [findsSum(skill, at, tool)] : []),
    costSum({ title: `Each ${go}`, per: `a ${go}`, tool, kind, xp: B.skills.xpPerTry }),
  ];
}

export function plotsMath({ level, month, tools }: { level: number; month?: RealMonth; tools: readonly OwnedTool[] | null }): Sum[] {
  const kind = "watering-can";
  const tool = using(kind, tools);
  const chance = chanceSum({ title: "A fruit from a plant", total: "Your chance", skill: "farming", level, tool, kind });
  return [
    { ...chance, note: [chance.note, `For each plant that sprouted and was watered yesterday. A seed sprouts after ${B.farming.daysToSprout} waterings${month === 11 ? `, and one planted this month starts with ${B.blessings.novemberWateredDays}` : ""}.`].filter(Boolean).join(" ") },
    costSum({ title: "Each plant watered", per: "a plant", tool, kind, xp: B.skills.xpPerWatering }),
  ];
}

const HERD = {
  barns: { title: "Milk from a cow", one: "cow", unfed: "A cow that wasn't fed never gives any." },
  coops: { title: "An egg from a chicken", one: "chicken", unfed: "A chicken that wasn't fed never gives one." },
  dogs: { title: "A dog bringing something back", one: "dog", unfed: "A dog that wasn't fed never finds anything." },
} as const;
export function ranchMath(where: keyof typeof HERD, { level, month, tools }: { level: number; month?: RealMonth; tools: readonly OwnedTool[] | null }): Sum[] {
  const kind = "milk-pail";
  const { title, one, unfed } = HERD[where];
  const tool = using(kind, tools);
  const chance = chanceSum({ title, total: "Your chance", skill: "ranching", level, tool, kind, month });
  return [{ ...chance, note: [chance.note, unfed].filter(Boolean).join(" ") }, costSum({ title: `Each ${one}`, per: `a ${one}`, tool, kind, xp: B.skills.xpPerTry })];
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const possessive = (s: string) => `${s}${s.endsWith("s") ? "'" : "'s"}`;

/** COMBAT-13 to COMBAT-18: both sides of a fight. */
export function fightMath({ enemy: met, name = "the monster", stage, level, tools }: { enemy: EnemyId | null; name?: string; stage: number; level: number; tools: readonly OwnedTool[] | null }): Sum[] {
  const C = B.combat;
  // COMBAT-17: before a delve nobody knows which one it will be, and the three are the same for now (a test says when they no longer are).
  const enemy = met ?? "rattlebones";
  const them = monsterStats(enemy, stage);
  const sword = using("sword", tools);
  const armor = using("armor", tools);
  const minus = (x: number) => plus(-x);
  /** COMBAT-14: from the lowest roll to the highest, after armor, and never under the least. */
  const range = (die: number, bonus: number, less: number, times = 1) => [1, die].map((roll) => Math.max(C.leastDamage, roll + bonus - less) * times).join(" to ").replace(/^(\d+) to \1$/, "$1");
  const element: Element | null = sword?.now.element ?? null;
  const weak = !!element && isWeakTo(enemy, element);
  const theirs: Element | null = C.attacksWith[enemy] ?? null;
  const guard = theirs && armor?.now.element === theirs ? armor.now.elementBlock : 0;
  const block = (armor?.now.armor ?? 0) + guard;
  const limits = `Never under ${C.lowestHit}% or over ${C.highestHit}%.`;
  return [
    {
      title: "You hit",
      lines: [
        ["Everyone starts with", `${C.baseHit}%`],
        [`Combat level ${n(level)}`, percent(level)],
        ...(sword ? ([[sword.name, percent(sword.plain.attackBonus)]] as Line[]) : []),
        ...when((sword?.now.attackBonus ?? 0) - (sword?.plain.attackBonus ?? 0), sword?.rune ?? "", percent),
        ...when(-them.defense, `${cap(possessive(name))} defense`, percent),
      ],
      total: ["Your chance to hit", `${hitChance(level, sword?.now.attackBonus ?? 0, them.defense)}%`],
      note: sword ? limits : none("sword"),
    },
    {
      title: "How hard you hit",
      lines: [
        [`A d${C.swordDie}`, `1 to ${C.swordDie}`],
        ...(sword ? ([[sword.name, plus(sword.plain.damageBonus)]] as Line[]) : []),
        ...when((sword?.now.damageBonus ?? 0) - (sword?.plain.damageBonus ?? 0), sword?.rune ?? "", (x) => plus(x)),
        ...when(them.armor, `${cap(possessive(name))} armor`, minus),
        ...(weak ? ([[`Weak to ${element}`, `×${C.weakTimes}`]] as Line[]) : []),
      ],
      total: ["Your damage", `${range(C.swordDie, sword?.now.damageBonus ?? 0, them.armor, weak ? C.weakTimes : 1)}${element ? ` ${element}` : ""}`],
      note: `A hit always does at least ${C.leastDamage}.`,
    },
    {
      title: `${cap(name)} hits`,
      lines: [["Everyone starts with", `${C.baseHit}%`], ...when(them.offense, "Its offense", percent), [`Your Combat level ${n(level)}`, percent(-level)]],
      total: ["Its chance to hit you", `${hitChance(them.offense, 0, level)}%`],
      note: limits,
    },
    {
      title: `How hard ${name} hits`,
      lines: [
        ...when(them.damageBonus, "Its extra damage", (x) => plus(x)),
        ...(armor ? ([[armor.name, minus(armor.now.armor)]] as Line[]) : []),
        ...when(guard, armor?.rune ?? "", minus),
        ...[...MONSTER_MOVES[enemy]].reverse().map((id): Line => {
          const m = C.moves[id];
          return [`${met ? MOVE_NAMES[id] : m.rechargeDie ? "Its strong move" : "Its usual move"}, a d${m.damageDie}${m.rechargeDie ? `, on a 1 on a d${m.rechargeDie}` : ""}`, range(m.damageDie, m.damageBonus + them.damageBonus, block)];
        }),
      ],
      note: armor ? "The moves already have your armor taken off." : "You're wearing no armor.",
    },
    {
      title: "Who goes first",
      lines: [["You roll", `d${C.initiativeDie} + ${n(level)}`], [`${cap(name)} rolls`, `d${C.initiativeDie} + ${them.initiative}`]],
      note: "The higher goes first, and on a tie, you do.",
    },
    costSum({ title: "Each attack", per: "an attack", tool: sword, kind: "sword", xp: B.skills.xpPerTry }),
    ...(armor ? [{ title: "Each hit you take", lines: [["Uses it takes from your armor", "1"], ["Combat XP", n(B.skills.xpPerTry)], ...(armor.now.xpTimes === 1 ? [] : ([[armor.rune!, `×${armor.now.xpTimes}`]] as Line[]))] as Line[], ...(armor.now.xpTimes === 1 ? {} : { total: [`Combat XP, with ${armor.rune!}`, n(B.skills.xpPerTry * armor.now.xpTimes)] as Line }) }] : []),
  ];
}
