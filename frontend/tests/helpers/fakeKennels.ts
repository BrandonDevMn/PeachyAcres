import type { Dog, DogsResponse } from "@shared/types";

/** The server's answer for these dogs, four to a kennel in order (docs/design/dogs.md). A null is an open spot. */
export function fakeKennels(dogs: (Dog | null)[]): DogsResponse {
  const count = Math.ceil(dogs.length / 4);
  const spots = Array.from({ length: count * 4 }, (_, i) => dogs[i] ?? null);
  const each = 50 * 2 ** count;
  return {
    kennels: Array.from({ length: count }, (_, i) => {
      const inside = spots.slice(i * 4, i * 4 + 4);
      return { kennel: i + 1, dogs: inside, trough: inside.some((d) => d?.trough) ? 1 : 0 };
    }),
    beds: spots.map((dog, i) => ({ bed: i + 1, dog })),
    nextCost: { "wood-planks": each, stone: each, gold: each },
  };
}
