import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Month } from "@shared/types";
import App from "../src/App";
import Backdrop from "../src/components/Backdrop";
import { Night } from "../src/components/SleepNight";
import { BACKDROPS, OFFLINE_PICTURES, PRELOAD_IMAGES } from "../src/icons";
import { viewFor } from "../src/frame";
import { showSeason } from "../src/season";

// Covers docs/ux/app-shell.md SHELL-23 to SHELL-25, docs/ux/art.md ART-3 and docs/ux/sleep.md SLEEPUI-5.

const picture = () => screen.queryAllByTestId("backdrop")[0]?.querySelector("img") ?? null;

beforeEach(() => {
  window.localStorage.clear();
});

describe("SHELL-23: the farm behind the game", () => {
  it("fills the window, and is only decoration", () => {
    render(<Backdrop />);
    const box = screen.getByTestId("backdrop");
    expect(box).toHaveAttribute("aria-hidden", "true");
    expect(box).toHaveClass("fixed", "inset-0", "pointer-events-none");
    expect(picture()).toHaveClass("h-full", "w-full", "object-cover");
    expect(picture()).toHaveAttribute("alt", "");
  });
});

describe("SHELL-24: the season's own picture", () => {
  it("is Spring's the first time, then follows the farmer's calendar, and is remembered", () => {
    const first = render(<Backdrop />);
    expect(picture()).toHaveAttribute("src", "/backdrops/sprong.webp");
    act(() => showSeason("winturr"));
    expect(picture()).toHaveAttribute("src", "/backdrops/winturr.webp");
    first.unmount();
    render(<Backdrop />);
    expect(picture()).toHaveAttribute("src", "/backdrops/winturr.webp");
  });

  it("something odd kept on the device counts as nothing kept", () => {
    window.localStorage.setItem("season", JSON.stringify("monsoon"));
    render(<Backdrop />);
    expect(picture()).toHaveAttribute("src", "/backdrops/sprong.webp");
  });

  it("shows only the plain color until it has loaded", () => {
    render(<Backdrop />);
    expect(picture()).toHaveClass("opacity-0");
    fireEvent.load(picture()!);
    expect(picture()).not.toHaveClass("opacity-0");
    act(() => showSeason("soomer"));
    expect(picture()).toHaveClass("opacity-0");
  });
});

describe("SHELL-25: an upright phone never downloads it", () => {
  it("the game fills that screen, so there's no picture to ask for", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<App />);
    expect(viewFor({ width: 440, height: 956, safe: { top: 62, right: 0, bottom: 34, left: 0 } }, "auto").main).toBeNull();
    expect(screen.queryByTestId("backdrop")).toBeNull();
  });

  it("it isn't fetched ahead or kept for offline", () => {
    for (const url of Object.values(BACKDROPS)) {
      expect(PRELOAD_IMAGES).not.toContain(url);
      expect(OFFLINE_PICTURES).not.toContain(url);
    }
  });
});

describe("ART-3: the files", () => {
  it.each(["sprong", "soomer", "fumble", "winturr"] satisfies Month[])("%s is a WebP under 500 KB", (month) => {
    const file = join(__dirname, "../public", BACKDROPS[month]);
    expect(readFileSync(file).subarray(8, 12).toString()).toBe("WEBP");
    expect(statSync(file).size).toBeLessThan(500_000);
  });
});

it("SLEEPUI-5: the night covers the game's strip, not the farm beside it", () => {
  render(<Night />);
  expect(screen.getByTestId("night")).toHaveClass("fixed", "inset-0", "mx-auto", "max-w-[var(--strip,440px)]");
});

it("SHELL-24: signed in, the farm behind the game is the farmer's season", async () => {
  const answers: Record<string, object> = {
    "/api/v1/me/character": { character: { userName: "Wren", iconId: "fox", date: { dayCount: 60, year: 1, month: "fumble", day: 5 } } },
    "/api/v1/me/farm": { farm: { name: "Wren Farm", iconId: "cottage" } },
  };
  vi.stubGlobal("fetch", vi.fn(async (url: string) => Response.json(answers[url] ?? { ok: true, db: true })));
  Object.assign(window, { innerWidth: 1180, innerHeight: 820 });
  render(<App />);
  expect(picture()).toHaveAttribute("src", "/backdrops/sprong.webp");
  await waitFor(() => expect(picture()).toHaveAttribute("src", "/backdrops/fumble.webp"));
});
