import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { openPlace } from "./helpers/nav";

// Covers docs/ux/design-system.md DS-20 in the whole game; each page's own buttons are in its own tests.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const statsOf = (energy: number) => ({ energy: { current: energy, max: 100 }, health: { current: 10, max: 10 } });
type Bag = Record<string, number>;

function game(energy: number, bag: Bag, answers: Record<string, () => Response> = {}) {
  let now = energy;
  const posts: string[] = [];
  const items = () => Object.entries({ "fishing-pole": 1, ...bag }).filter(([, n]) => n > 0).map(([itemId, quantity]) => ({ itemId, quantity }));
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const path = url.replace("/api/v1", "");
      if (init?.method === "POST") posts.push(path);
      if (answers[path]) return answers[path]!();
      if (path === "/me") return Response.json({ signedIn: true });
      if (path === "/me/character") return Response.json({ character: { userName: "Wren", iconId: "fox", stats: statsOf(now), date: { dayCount: 0, year: 1, month: "sprong", day: 1 } } });
      if (path === "/me/farm") return Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } });
      if (path === "/health") return Response.json({ ok: true, db: true });
      if (path === "/me/inventory") return Response.json({ items: items() });
      if (path === "/me/inventory/meals") {
        const { itemId } = JSON.parse(String(init!.body)) as { itemId: string };
        bag[itemId]! -= 1;
        now += 3; // half of what Milk gives, so it takes two
        return Response.json({ energy: 3, health: 0, stats: statsOf(now), items: items() });
      }
      return new Response("", { status: 500 });
    }),
  );
  return posts;
}
const open = async () => {
  render(<App />);
  await screen.findByRole("heading", { name: "Todos" });
  await openPlace("Fishing");
  const cast = screen.getByRole("button", { name: /Cast your line/ });
  await waitFor(() => expect(cast).toBeEnabled());
  await userEvent.click(cast);
};
const popup = () => screen.findByRole("dialog", { name: "Out of energy" });

describe('DS-20: "Out of energy"', () => {
  it("says what it takes, lists only food that gives energy, and eating goes on until there's enough", async () => {
    const posts = game(1, { milk: 3, trout: 4 });
    await open();
    const sheet = await popup();
    expect(sheet).toHaveTextContent("That takes 6 energy, and you have 1. Eat something, or sleep to fill it up.");
    expect(within(sheet).getAllByRole("listitem").map((r) => r.textContent)).toEqual(["Milk ×3+1 health, +6 energyDrink"]);
    expect(posts).toEqual([]);
    await userEvent.click(within(sheet).getByRole("button", { name: "Drink Milk" }));
    await waitFor(() => expect(sheet).toHaveTextContent("you have 4"));
    expect(sheet).toHaveTextContent("Milk ×2");
    await userEvent.click(within(sheet).getByRole("button", { name: "Drink Milk" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(posts).toEqual(["/me/inventory/meals", "/me/inventory/meals"]);
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveTextContent("7/100");
  });

  it("with no food it only offers sleep, which opens the Sleep page", async () => {
    game(1, {});
    await open();
    const sheet = await popup();
    expect(sheet).toHaveTextContent("Sleep to fill it up.");
    expect(within(sheet).queryByRole("list")).not.toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole("button", { name: "Go to sleep" }));
    expect(await screen.findByRole("heading", { name: "Ready for tomorrow?" })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("Not now closes it, and the next tap opens it again", async () => {
    game(1, {});
    await open();
    await userEvent.click(within(await popup()).getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: /Cast your line/ }));
    expect(await popup()).toBeInTheDocument();
  });

  it("a refusal from the server opens it too; a meal refused shows the server's words", async () => {
    const no = (code: string, message: string) => () => Response.json({ error: { code, message } }, { status: 409 });
    game(50, { milk: 1 }, { "/me/fishing/casts": no("too_tired", "Too tired to fish."), "/me/inventory/meals": no("in_battle", "You're in a battle!") });
    await open();
    const sheet = await popup();
    expect(sheet).toHaveTextContent("You don't have enough energy for that.");
    await userEvent.click(within(sheet).getByRole("button", { name: "Drink Milk" }));
    expect(await within(sheet).findByText("You're in a battle!")).toBeInTheDocument();
  });

  it("a lost connection while eating goes offline", async () => {
    game(1, { milk: 1 }, { "/me/inventory/meals": () => new Response("", { status: 500 }) });
    await open();
    await userEvent.click(within(await popup()).getByRole("button", { name: "Drink Milk" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
