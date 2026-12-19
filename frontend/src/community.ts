// Bonnie McTogether and her letters, docs/specs/043-community-center.md. Every line here is the
// user's (2026-12-19); change the spec before changing the wording.

export const BONNIE = {
  name: "Bonnie McTogether",
  menuLine: "Weekly town goals and medals",
  catchphrase: "It takes a village, and I've got the clipboard!",
  greetings: [
    "There you are! Ready to put the 'unity' in community?",
    "Many hands make light work. Especially if they're carrying snacks!",
    "Welcome, neighbor! Every little contribution makes a big difference.",
  ],
  thanks: "Every bit counts! I'll put another happy little tick on my clipboard.",
  reached: "We did it! Somebody open the emergency confetti cupboard!",
  missed: "We didn't quite make it, but that's alright. A peach doesn't ripen overnight!",
} as const;

/** The medal letters, by place (1st, 2nd, 3rd), signed by Bonnie. */
export const LETTERS: Record<1 | 2 | 3, string> = {
  1: "You came 1st this week! Your incredible generosity earned you a Gold Community Medal, and I've used an entirely unreasonable amount of confetti in your honor.",
  2: "You came 2nd this week! Please accept this Silver Community Medal and a tremendous thank-you from everyone in Peachyville.",
  3: "You came 3rd this week! You've earned a Bronze Community Medal and a permanent spot in my very crowded scrapbook of wonderful neighbors.",
};
export const SIGNATURE = "Bonnie McTogether";

/** Rule 9: "Ends Sunday" while more than a day is left, then hours, then minutes. */
export function endsText(endsAt: number, now: number): string {
  const left = endsAt - now;
  if (left > 86_400_000) return "Ends Sunday";
  if (left > 3_600_000) return `Ends in ${Math.ceil(left / 3_600_000)}h`;
  return `Ends in ${Math.max(1, Math.ceil(left / 60_000))}m`;
}
