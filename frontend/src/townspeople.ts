import { TOWNSPEOPLE, type Townsperson } from "@shared/townspeople";
import { WALTER_SAYS } from "./carpenter";
import { LOLA } from "./casino";
import { BONNIE } from "./community";
import { BUDDY } from "./guilds";
import { PAIGE } from "./library";
import { type Page, PAGES } from "./menus";
import { DAISY_GRAZER, GILL_NETTER, MARNIE_TRINKETT, PETUNIA_POTTS, ROCKY_RHODES, TIMBER_WOODS } from "./merchants";

// Everyone in town by name and place, for the News Board and Relationships
// (docs/design/news-board.md). Their names live with their words.

const WHO: Record<Townsperson, { name: string; page: Page }> = {
  gill: { name: GILL_NETTER.name, page: "gill" },
  rocky: { name: ROCKY_RHODES.name, page: "rocky" },
  petunia: { name: PETUNIA_POTTS.name, page: "petunia" },
  timber: { name: TIMBER_WOODS.name, page: "timber" },
  marnie: { name: MARNIE_TRINKETT.name, page: "marnie" },
  bonnie: { name: BONNIE.name, page: "community" },
  walter: { name: WALTER_SAYS.name, page: "walter" },
  daisy: { name: DAISY_GRAZER.name, page: "daisy" },
  lola: { name: LOLA.name, page: "lola" },
  buddy: { name: BUDDY.name, page: "guilds" },
  paige: { name: PAIGE.name, page: "library" },
};

export const personName = (id: Townsperson) => WHO[id].name;

/** In the town's order (TOWN-1). */
export const TOWN_LIST = TOWNSPEOPLE.map((id) => ({ id, name: WHO[id].name, place: PAGES[WHO[id].page].name }));
