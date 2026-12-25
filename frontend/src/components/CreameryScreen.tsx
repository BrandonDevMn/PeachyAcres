import { balance } from "@shared/balance";
import { DAIRY, type DairyId, dairyNeeds } from "@shared/creameries";
import { type ItemId, itemName } from "@shared/items";
import type { CreameriesResponse, CreameryWorkResponse } from "@shared/types";
import { getCreameries, loadCreameries, mappedAnswer, takeDairy } from "../api";
import { creameryIcon } from "../icons";
import MachinesScreen, { type MachineKind, type MachinePageProps } from "./MachinesScreen";

// The Creamery page, docs/ux/creameries.md (CREAMUI).

const worked = ({ creameries, nextCost, ...rest }: CreameryWorkResponse) => ({ state: { creameries, nextCost }, ...rest });

export const CREAMERY: MachineKind<CreameriesResponse> = {
  Name: "Creamery",
  Names: "Creameries",
  key: "creameries",
  loading: "Rinsing the vats…",
  seller: "Walter Wall can build you one.",
  energy: balance.creamery,
  recipes: DAIRY.map((id) => ({ load: id, makes: id, needs: dairyNeeds(id), shows: Object.keys(dairyNeeds(id)) as ItemId[] })),
  working: ({ makes }) => `Making ${itemName(makes)}. Ready tomorrow.`,
  icon: creameryIcon,
  read: getCreameries,
  machinesOf: (s) => s.creameries.map((m) => ({ n: m.creamery, load: m.making, ready: m.ready })),
  load: (load, target) => mappedAnswer(loadCreameries({ makes: load as DairyId, ...("all" in target ? target : { creamery: target.n }) }), worked),
  take: (target) => mappedAnswer(takeDairy("all" in target ? target : { creamery: target.n }), worked),
};

export default function CreameryScreen(props: MachinePageProps) {
  return <MachinesScreen kind={CREAMERY} {...props} />;
}
