import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Card } from "@shared/types";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RANK_NAME, SUIT_NAME } from "../src/components/cards";
import { CARD_SHAPE, CardBack, CardFront } from "../src/components/PlayingCard";
import { CARD_BACK, CARD_PICTURES, OFFLINE_PICTURES, PRELOAD_IMAGES } from "../src/icons";

// Covers docs/ux/cards.md.

const front = (rank: Card["rank"], suit: Card["suit"]) => render(<CardFront card={{ rank, suit }} />).container.firstElementChild!;
const pictures = (card: Element) => [...card.querySelectorAll("img")].map((i) => i.getAttribute("src"));

describe("CARDS: the farm's playing cards", () => {
  it("CARDS-1, CARDS-3: a classic suit in the corner, and its animal below", () => {
    expect(SUIT_NAME).toEqual({ hearts: "hearts", diamonds: "diamonds", clubs: "clubs", spades: "spades" });
    for (const [suit, animal, red] of [["hearts", "dog", true], ["diamonds", "hen", true], ["clubs", "pig", false], ["spades", "cow", false]] as const) {
      const card = front("7", suit);
      expect(card.textContent).toBe("7");
      expect(card.querySelector("svg")).toHaveAttribute("data-suit", suit); // a shape, so never an emoji
      expect(card.className.includes("text-[#b91c1c]")).toBe(red);
      expect(pictures(card)).toEqual([`/cards/suit-${animal}.webp`]);
    }
  });

  it("CARDS-2: a card always keeps its shape", () => {
    const css = readFileSync(join(__dirname, "../src/index.css"), "utf8");
    const [, w, h] = /\.playing-card \{[^}]*aspect-ratio: (\d+) \/ (\d+);/.exec(css)!;
    expect(Number(h) / Number(w)).toBeCloseTo(CARD_SHAPE);
    expect(front("2", "clubs")).toHaveClass("playing-card");
  });

  it("CARDS-3: aces and face cards are painted, the rest show their suit; the back is the peach", () => {
    for (const rank of Object.keys(RANK_NAME) as Card["rank"][]) {
      const painted = { A: "ace", J: "jack", Q: "queen", K: "king" }[rank as string];
      expect(pictures(front(rank, "clubs"))).toEqual([painted ? `/cards/${painted}-pig.webp` : "/cards/suit-pig.webp"]);
    }
    expect(render(<CardBack />).container.querySelector("img")).toHaveAttribute("src", CARD_BACK);
  });

  it("CARDS-4: all 21 pictures are there, load with the rest and are kept for no connection", () => {
    expect(new Set(CARD_PICTURES).size).toBe(21);
    for (const file of CARD_PICTURES) expect(existsSync(join(__dirname, "../public", file))).toBe(true);
    expect(PRELOAD_IMAGES).toEqual(expect.arrayContaining([...CARD_PICTURES]));
    expect(OFFLINE_PICTURES).toEqual(expect.arrayContaining([...CARD_PICTURES]));
  });
});
