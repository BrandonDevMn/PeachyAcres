import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { forgetKnown } from "../src/known";
import { setMyTools } from "../src/myTools";

/** Tests are played on the user's upright iPhone unless they turn it (LAYOUT-2). */
export const holdPhone = () => Object.assign(window, { innerWidth: 440, innerHeight: 956 });
if (typeof window !== "undefined") holdPhone();

afterEach(() => {
  cleanup();
  forgetKnown();
  setMyTools(null);
  if (typeof window !== "undefined") holdPhone();
  for (const key of Object.keys(globalThis.localStorage ?? {})) if (key.startsWith("recent-places-")) localStorage.removeItem(key); // SHELL-18
  for (const key of Object.keys(globalThis.localStorage ?? {})) if (key.startsWith("switch-") || key === "layout") localStorage.removeItem(key); // MISC-17
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
