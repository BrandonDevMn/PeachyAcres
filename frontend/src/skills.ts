import type { SkillId } from "@shared/types";
import { fieldIcon, itemIcon, menuIcon } from "./icons";

// Skills, docs/specs/053-skills.md: names and pictures. The server keeps the XP and levels.
// Until the skill icons arrive, each uses an existing picture of its activity.

export const SKILL_NAME: Record<SkillId, string> = {
  fishing: "Fishing",
  mining: "Mining",
  foraging: "Foraging",
  farming: "Farming",
  ranching: "Ranching",
  combat: "Combat",
};

export const skillIcon = (skill: SkillId): string =>
  ({
    fishing: menuIcon("fishing"),
    mining: menuIcon("mining"),
    foraging: menuIcon("foraging"),
    farming: fieldIcon("soil"),
    ranching: menuIcon("barns"),
    combat: itemIcon("sword"),
  })[skill];
