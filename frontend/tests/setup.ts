import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { forgetKnown } from "../src/known";
import { setMyTools } from "../src/myTools";

afterEach(() => {
  cleanup();
  forgetKnown();
  setMyTools(null);
  for (const key of Object.keys(globalThis.localStorage ?? {})) if (key.startsWith("recent-places-")) localStorage.removeItem(key); // SHELL-18
  for (const key of Object.keys(globalThis.localStorage ?? {})) if (key.startsWith("switch-")) localStorage.removeItem(key); // MISC-17
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
