import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { forgetKnown } from "../src/known";
import { setMyTools } from "../src/myTools";

afterEach(() => {
  cleanup();
  forgetKnown();
  setMyTools(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
