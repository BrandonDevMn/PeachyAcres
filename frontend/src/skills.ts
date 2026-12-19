import type { SkillId } from "@shared/types";
import { skillPicture } from "./icons";

// Skills, docs/specs/053-skills.md: names and pictures. The server keeps the XP and levels.

export const SKILL_NAME: Record<SkillId, string> = {
  fishing: "Fishing",
  mining: "Mining",
  foraging: "Foraging",
  farming: "Farming",
  ranching: "Ranching",
  combat: "Combat",
};

export const skillIcon = (skill: SkillId): string => skillPicture(skill);
