import type { Month } from "./types";

// What each season is called, docs/design/time.md. The ids (sprong and so on)
// stay as they are in the API and the database (docs/tech/backend.md); only these names are shown.
export const MONTH_NAMES: Record<Month, string> = {
  sprong: "Spring",
  soomer: "Summer",
  fumble: "Fall",
  winturr: "Winter",
};
