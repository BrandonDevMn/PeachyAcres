import type { Card } from "@shared/types";

// How playing cards read, docs/ux/cards.md: Blackjack and solitaire.

/** CARDS-1: the classic symbols' outlines in a 24 by 24 square. Shapes, not letters: fonts draw the four at different sizes. */
export const SUIT_SHAPE: Record<Card["suit"], string> = {
  hearts: "M12 22C5 16.5 1 12.5 1 7.8 1 4.4 3.6 2 6.7 2 9 2 11 3.2 12 5.2 13 3.2 15 2 17.3 2 20.4 2 23 4.4 23 7.8 23 12.5 19 16.5 12 22Z",
  diamonds: "M12 1 21 12 12 23 3 12Z",
  spades: "M12 1C18 6.5 23 10 23 14.3 23 17.2 20.9 19 18.5 19 16.6 19 14.9 18 13.7 16.4 13.9 19.3 14.8 21.3 16.5 23H7.500C9.2 21.3 10.1 19.3 10.3 16.4 9.1 18 7.4 19 5.5 19 3.1 19 1 17.2 1 14.3 1 10 6 6.5 12 1Z",
  clubs: "M12 1A5.3 5.3 0 0 1 16.3 9.4 5.3 5.3 0 1 1 13.7 16.400C13.9 19.3 14.8 21.3 16.5 23H7.500C9.2 21.3 10.1 19.3 10.3 16.400A5.3 5.3 0 1 1 7.7 9.4 5.3 5.3 0 0 1 12 1Z",
};
export const SUIT_NAME: Record<Card["suit"], string> = { hearts: "hearts", diamonds: "diamonds", clubs: "clubs", spades: "spades" };
/** CARDS-3: the animal each suit has. */
export const SUIT_ANIMAL = { hearts: "dog", diamonds: "hen", clubs: "pig", spades: "cow" } as const satisfies Record<Card["suit"], string>;
export const RANK_NAME: Record<Card["rank"], string> = { A: "Ace", J: "Jack", Q: "Queen", K: "King", "2": "2", "3": "3", "4": "4", "5": "5", "6": "6", "7": "7", "8": "8", "9": "9", "10": "10" };
export const isRed = (suit: Card["suit"]) => suit === "hearts" || suit === "diamonds";
