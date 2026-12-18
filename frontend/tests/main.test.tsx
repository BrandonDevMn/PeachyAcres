import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

describe("main entry", () => {
  beforeEach(() => {
    vi.resetModules();
    document.body.innerHTML = "";
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
  });

  it("mounts the app into #root", async () => {
    document.body.innerHTML = '<div id="root"></div>';
    await import("../src/main");
    expect(await screen.findByRole("heading", { name: "Peachy Acres" })).toBeInTheDocument();
  });

  it("fails loudly when #root is missing", async () => {
    await expect(import("../src/main")).rejects.toThrow("Missing #root element in index.html");
  });
});
