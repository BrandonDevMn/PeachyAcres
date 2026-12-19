// Typed names, docs/specs/047-typed-names.md. Shared by the server (which decides) and the page
// (which warns as you type). Every rule here is the user's (2026-12-19).

export const NAME_MIN = 3;
export const NAME_MAX = 20;

/** Spaces at the ends trimmed, and runs of spaces made one. */
export function cleanName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export type NameProblem = "length" | "characters" | "rude";

/** What the player sees for each problem. */
export const NAME_PROBLEM_TEXT: Record<NameProblem, string> = {
  length: "3 to 20 characters",
  characters: "Letters, numbers, spaces, - and ' only",
  rude: "Please pick a different name",
};

export const TAKEN_TEXT = "That name is taken";

/** Letters in any language (é, ñ, ü), numbers, spaces, - and '; at least one letter or number. */
const ALLOWED = /^[\p{L}\p{M}\p{N} '-]+$/u;
const HAS_LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;

/**
 * A short built-in list of slurs and swears (the user's choice). Matched inside the name with
 * spaces, numbers and punctuation taken out, so "F u c k" and "fu-ck" are caught too. Words that
 * hide inside ordinary ones ("ass" in "Grass") are left off on purpose.
 */
const RUDE = [
  "fuck",
  "shit",
  "cunt",
  "bitch",
  "bastard",
  "whore",
  "slut",
  "twat",
  "wank",
  "nigger",
  "nigga",
  "faggot",
  "retard",
  "tranny",
  "kike",
  "nazi",
];

/** The first problem with a cleaned name, or null if it's fine. */
export function nameProblem(name: string): NameProblem | null {
  const length = [...name].length;
  if (length < NAME_MIN || length > NAME_MAX) return "length";
  if (!ALLOWED.test(name) || !HAS_LETTER_OR_NUMBER.test(name)) return "characters";
  const squashed = name
    .normalize("NFD")
    .replace(/[^\p{L}]/gu, "")
    .toLowerCase();
  if (RUDE.some((word) => squashed.includes(word))) return "rude";
  return null;
}

/** Names are unique ignoring upper and lower case (and spacing, since names are cleaned first). */
export function nameKey(name: string): string {
  return cleanName(name).toLowerCase();
}
