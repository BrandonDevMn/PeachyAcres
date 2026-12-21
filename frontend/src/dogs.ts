import { balance } from "@shared/balance";
import type { DogCoat } from "@shared/types";
import { animalIcon, dogBedIcon, menuIcon } from "./icons";

// Cavaliers, docs/design/dogs.md. Every line is the user's (DOGS.md), verbatim; {name} and
// {item} are filled in.

export const DOG_PRICE = balance.animals.cavalierPrice;
export const ADVENTURE_ENERGY = balance.animals.adventureEnergy;

export const DOGS_SAY = {
  daisyShop: "Cavaliers are cuddly little shadows with ears like silk!",
  daisyBought: "Oh, {name} already knows you’re their favorite—happy birthday, little one!",
  noBed: "Every bed is spoken for, sugar—ask Walter to make another!",
  walterShop: "Round, snug, and tea-break tested—every pup deserves a proper bed.",
  walterBuilt: "There we are! I call this one the Snuggle-Nest—mind the fresh sawdust.",
  found: ["{name} trots home proudly with {item}!", "A muddy nose, a wagging tail, and {item}—well found, {name}!", "{name} drops {item} at your feet and beams."],
  empty: ["{name} found no treasure, but brought back plenty of tail wags.", "No luck today—{name} still had a lovely sniff around.", "{name} returns empty-pawed and ready for a cuddle."],
  tired: "You need 5 energy to set off on a dog adventure.",
  alreadyWent: "{name} has already had today’s adventure.",
} as const;

/** A line with the dog's name and the find put in. */
export const fill = (line: string, name: string, item = "") => line.replaceAll("{name}", name).replaceAll("{item}", item);

export const COAT_NAME: Record<DogCoat, string> = { blenheim: "Blenheim", "black-tan": "Black and tan" };
export const dogPicture = (coat: DogCoat) => animalIcon(coat === "blenheim" ? "cavalier" : "cavalier-black-tan");
export const sleepingPicture = (coat: DogCoat) => dogBedIcon(coat === "blenheim" ? "dog" : "dog-black-tan");
export const dogsMenuIcon = (coat: DogCoat | undefined) => menuIcon(coat === "black-tan" ? "dogs-black-tan" : "dogs");
