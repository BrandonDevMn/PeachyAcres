import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { NewsBoardScreen } from "../src/components/NewsBoardScreen";
import { ALL_ICONS } from "../src/icons";
import { NEWS_BOARD } from "../src/menus";
import { tabOf } from "../src/tabs";

// Covers docs/specs/042-monthly-blessings.md (browser side): the News Board inside Town shows
// this month's blessing as its top post. The server decides the month and the rules.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

afterEach(() => vi.unstubAllGlobals());

const MARCH = { month: 3, blessing: { month: 3, name: "Blessing of March", text: "Fishing finds something more often this month: 60% instead of 50%." } };

function town(blessing: unknown) {
  const fetch = vi.fn(async (url: string) => {
    if (url === "/api/v1/me") return Response.json({ signedIn: true });
    if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox" } });
    if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
    if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
    if (url === "/api/v1/me/inventory") return Response.json({ items: [] });
    if (url === "/api/v1/me/field") return Response.json({ slots: [] });
    if (url === "/api/v1/blessing") return blessing instanceof Error ? Promise.reject(blessing) : Response.json(blessing);
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

describe("The News Board inside Town", () => {
  it("is listed last in Peachyville and shows this month's blessing on top", async () => {
    town(MARCH);
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: "Go to Peachyville" }));
    const rows = within(screen.getByRole("list", { name: "People" })).getAllByRole("button");
    const row = rows.at(-1)!;
    expect(row).toHaveTextContent("News Board");
    expect(row).toHaveTextContent("This month's blessing");
    expect(row.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-news-board.png");
    await userEvent.click(row);

    const bar = screen.getByRole("banner");
    expect(within(bar).getByRole("heading", { name: "News Board" })).toBeInTheDocument();
    const post = (await screen.findByRole("list", { name: "News" })).querySelector("article")!;
    expect(within(post).getByRole("heading", { name: "Blessing of March" })).toBeInTheDocument();
    expect(post).toHaveTextContent("60% instead of 50%");
    expect(post.querySelector("img")?.getAttribute("src")).toBe("/icons/game-blessing.png");

    await userEvent.click(within(bar).getByRole("button", { name: "About the News Board" }));
    expect(screen.getByRole("dialog", { name: "News Board" })).toHaveTextContent(NEWS_BOARD.info);
    expect(tabOf("news")).toBe("explore");
  });

  it("says so in a month without a blessing (December)", async () => {
    town({ month: 12, blessing: null });
    render(<NewsBoardScreen onOffline={() => {}} />);
    expect(screen.getByRole("status")).toHaveTextContent("Reading the board…");
    expect(await screen.findByRole("heading", { name: "No blessing in December" })).toBeInTheDocument();
    expect(screen.getByText("There's no blessing this month. Check back next month!")).toBeInTheDocument();
  });

  it("goes offline when the board can't load", async () => {
    town(new Error("offline"));
    const onOffline = vi.fn();
    render(<NewsBoardScreen onOffline={onOffline} />);
    await vi.waitFor(() => expect(onOffline).toHaveBeenCalled());
  });

  it("has its two pictures", () => {
    expect(ALL_ICONS).toEqual(expect.arrayContaining(["menu-news-board", "game-blessing"]));
  });
});
