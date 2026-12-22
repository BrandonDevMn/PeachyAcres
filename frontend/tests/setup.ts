import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { forgetKnown } from "../src/known";

afterEach(() => {
  cleanup();
  forgetKnown();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
