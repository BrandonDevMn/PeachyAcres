// DS-20: a button that costs more energy than there is opens "Out of energy" (components/OutOfEnergy.tsx).

/** Fired on window when something needs more energy than the player has: the energy it needs, or undefined when only the server knows. */
export const OUT_OF_ENERGY_EVENT = "peachy:out-of-energy";

export const outOfEnergy = (need?: number): void => void window.dispatchEvent(new CustomEvent(OUT_OF_ENERGY_EVENT, { detail: need }));

/** A tap that costs energy: does it, or opens the pop-up. Energy not known yet counts as enough: the server decides. */
export const withEnergy = (energy: number | undefined, need: number, act: () => unknown) => (): void => {
  if (energy !== undefined && energy < need) outOfEnergy(need);
  else void act();
};
