import type { Card } from "@shared/types";
import { CARD_BACK, cardPicture, suitPicture } from "../icons";
import { SUIT_ANIMAL, SUIT_SHAPE, isRed } from "./cards";

// One playing card, docs/ux/cards.md (CARDS). It fills the width it's given and always keeps its shape.

/** CARDS-2: a card's height for each point of its width. The `playing-card` class says the same. */
export const CARD_SHAPE = 1.4;

const PAINTED: Partial<Record<Card["rank"], "ace" | "jack" | "queen" | "king">> = { A: "ace", J: "jack", Q: "queen", K: "king" };

/** `ring`: what goes around a card that's picked up or hinted. */
export function CardFront({ card, ring = "" }: { card: Card; ring?: string }) {
  const animal = SUIT_ANIMAL[card.suit];
  const painted = PAINTED[card.rank];
  return (
    <span aria-hidden="true" className={`playing-card playing-card-front ${isRed(card.suit) ? "text-[#b91c1c]" : "text-bark"} ${ring}`}>
      <span className="playing-card-corner">
        <span>{card.rank}</span>
        <svg viewBox="0 0 24 24" data-suit={card.suit} className="playing-card-symbol">
          <path d={SUIT_SHAPE[card.suit]} fill="currentColor" />
        </svg>
      </span>
      <img src={painted ? cardPicture(painted, animal) : suitPicture(animal)} alt="" draggable={false} className={painted ? "playing-card-painted" : "playing-card-suit"} />
    </span>
  );
}

export const CardBack = () => <img src={CARD_BACK} alt="" draggable={false} className="playing-card" />;
