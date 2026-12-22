import type { Card } from "@shared/types";

// How playing cards read and look, docs/design/casino.md: Blackjack and solitaire.

/** The \uFE0E keeps iPhones from drawing them as emoji. */
export const SUIT: Record<Card["suit"], string> = { hearts: "♥\uFE0E", diamonds: "♦\uFE0E", clubs: "♣\uFE0E", spades: "♠\uFE0E" };
export const SUIT_NAME: Record<Card["suit"], string> = { hearts: "hearts", diamonds: "diamonds", clubs: "clubs", spades: "spades" };
export const RANK_NAME: Record<Card["rank"], string> = { A: "Ace", J: "Jack", Q: "Queen", K: "King", "2": "2", "3": "3", "4": "4", "5": "5", "6": "6", "7": "7", "8": "8", "9": "9", "10": "10" };
