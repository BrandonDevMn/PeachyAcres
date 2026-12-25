import { balance } from "@shared/balance";
import { itemName } from "@shared/items";
import { type OreId, SMELTS, smeltNeeds } from "@shared/smelting";
import type { SmelterWorkResponse, SmeltersResponse } from "@shared/types";
import { getSmelters, loadSmelters, mappedAnswer, takeIngots } from "../api";
import { smelterIcon } from "../icons";
import MachinesScreen, { type MachineKind, type MachinePageProps } from "./MachinesScreen";

// Smelters, docs/ux/smelters.md (SMELTUI).

const worked = ({ smelters, nextCost, ...rest }: SmelterWorkResponse) => ({ state: { smelters, nextCost }, ...rest });

export const SMELTER: MachineKind<SmeltersResponse> = {
  Name: "Smelter",
  Names: "Smelters",
  key: "smelters",
  loading: "Stoking the fires…",
  seller: "Walter Wall can build you one.",
  energy: balance.smelting,
  recipes: SMELTS.map(({ ore, ingot }) => ({ load: ore, makes: ingot, needs: smeltNeeds(ore), shows: [ore] })),
  working: ({ load }) => `Smelting ${itemName(load as OreId)}. Ready tomorrow.`,
  icon: (state) => smelterIcon(state === "working" ? "lit" : state),
  read: getSmelters,
  machinesOf: (s) => s.smelters.map((m) => ({ n: m.smelter, load: m.ore, ready: m.ready })),
  load: (load, target) => mappedAnswer(loadSmelters({ ore: load as OreId, ...("all" in target ? target : { smelter: target.n }) }), worked),
  take: (target) => mappedAnswer(takeIngots("all" in target ? target : { smelter: target.n }), worked),
};

export default function SmeltersScreen(props: MachinePageProps) {
  return <MachinesScreen kind={SMELTER} {...props} />;
}
