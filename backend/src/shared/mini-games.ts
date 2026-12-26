import { balance } from "./balance";

// A mini game's round, docs/design/mini-games.md (MINI-2). Both sides use it: the server to charge, the page to say what it costs.

/** The goes in a round: as many as the energy allows, and the goes the tool is good for (SKILL-18: the last may take what remains). */
export const goesFor = (energy: number, energyPerGo: number, goesLeft: number): number => Math.max(0, Math.min(balance.miniGames.goesPerRound, Math.floor(energy / energyPerGo), goesLeft));
