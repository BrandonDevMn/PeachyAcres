import { BREWCE } from "../brewce";
import type { PersonIcon } from "../icons";
import { TAYLOR } from "../taylor";
import { TOWN_LOOKS } from "../townLooks";
import { personName } from "../townspeople";
import type { Townsperson } from "@shared/townspeople";
import type { Looks } from "@shared/types";

// The townspeople who can take a seat, docs/design/rooms.md (ROOM-7).

export type VillagerId = PersonIcon;
export const VILLAGERS: readonly VillagerId[] = ["lola", "gill", "rocky", "petunia", "marnie", "bonnie", "walter", "brewce", "daisy", "taylor", "buddy", "paige"];
export const villagerName = (id: VillagerId): string => (id === "brewce" ? BREWCE.name : id === "taylor" ? TAYLOR.name : personName(id as Townsperson));
export const villagerLooks = (id: VillagerId): Looks => ({ avatar: TOWN_LOOKS[id], armor: null });
