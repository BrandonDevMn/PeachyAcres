import { BREW_SWAP, POTIONS, type PotionId, potionNeeds } from "@shared/alchemy";
import { balance } from "@shared/balance";
import { itemName } from "@shared/items";
import type { AlchemyResponse, StandWorkResponse } from "@shared/types";
import { getAlchemy, loadStands, mappedAnswer, takePotions } from "../api";
import { alchemyIcon } from "../icons";
import MachinesScreen, { type MachineKind, type MachinePageProps } from "./MachinesScreen";

// The Alchemy page, docs/ux/alchemy.md (ALCHUI).

const worked = ({ stands, nextCost, ...rest }: StandWorkResponse) => ({ state: { stands, nextCost }, ...rest });

export const ALCHEMY: MachineKind<AlchemyResponse> = {
  Name: "Alchemy Stand",
  Names: "Alchemy Stands",
  key: "alchemy",
  loading: "Warming the flasks…",
  seller: "Brewce Charmwell sells them.",
  energy: balance.alchemy,
  recipes: POTIONS.map((id) => ({ load: id, makes: id, needs: potionNeeds(id)!, shows: [], swap: BREW_SWAP })),
  working: ({ makes }) => `Brewing a ${itemName(makes)}. Ready tomorrow.`,
  icon: alchemyIcon,
  read: getAlchemy,
  machinesOf: (s) => s.stands.map((m) => ({ n: m.stand, load: m.making, ready: m.ready })),
  load: (load, target, pick) => mappedAnswer(loadStands({ makes: load as PotionId, with: pick, ...("all" in target ? target : { stand: target.n }) }), worked),
  take: (target) => mappedAnswer(takePotions("all" in target ? target : { stand: target.n }), worked),
};

export default function AlchemyScreen(props: MachinePageProps) {
  return <MachinesScreen kind={ALCHEMY} {...props} />;
}
