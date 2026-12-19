import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import MerchantScreen, { forgetShops } from "../src/components/MerchantScreen";
import { ALL_ICONS } from "../src/icons";
import { MARNIE_MCKEEPSAKE } from "../src/merchants";
import { MARNIE } from "../src/menus";

// Covers docs/specs/040-marnie-mckeepsake.md, AC-1 and AC-4 (browser side).

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

afterEach(() => {
  vi.unstubAllGlobals();
  forgetShops();
});

function shop(items: { itemId: string; quantity: number }[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox" } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      if (url === "/api/v1/me/inventory") return Response.json({ items });
      if (url === "/api/v1/me/field") return Response.json({ slots: [] });
      if (url === "/api/v1/me/marnie") return Response.json({ prices: [{ itemId: "bone", price: 15 }, { itemId: "serpent-scale", price: 15 }, { itemId: "tuft-of-fur", price: 15 }], stock: [] });
      throw new Error(`unexpected ${url}`);
    }),
  );
}

describe("AC-1: Marnie in Peachyville", () => {
  it("fifth; her page, bio, greeting; no Buy section", async () => {
    shop([{ itemId: "bone", quantity: 2 }]);
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: "Go to Peachyville" }));
    const row = within(screen.getByRole("list", { name: "People" })).getAllByRole("button")[4]!;
    expect(row).toHaveTextContent("Marnie McKeepsake");
    expect(row).toHaveTextContent("Buys battle keepsakes");
    expect(row.querySelector("img")?.getAttribute("src")).toBe("/icons/person-marnie.png");
    await userEvent.click(row);
    const bar = screen.getByRole("banner");
    expect(within(bar).getByRole("heading", { name: "Marnie McKeepsake" })).toBeInTheDocument();
    expect(MARNIE_MCKEEPSAKE.greetings).toContain(screen.getByTestId("merchant-says").textContent);
    const list = await screen.findByRole("list", { name: "Your keepsakes" });
    expect(list).toHaveTextContent("Bone ×2");
    expect(screen.queryByRole("heading", { name: "Buy" })).not.toBeInTheDocument();
    await userEvent.click(within(bar).getByRole("button", { name: "About Marnie McKeepsake" }));
    expect(screen.getByRole("dialog", { name: "Marnie McKeepsake" })).toHaveTextContent(MARNIE.info);
    expect(MARNIE.info).toContain("only has one sleeve");
  });

  it("her empty line and catchphrase are the user's", async () => {
    shop([]);
    render(<MerchantScreen merchant={MARNIE_MCKEEPSAKE} onOffline={() => {}} />);
    await waitFor(() => expect(screen.getByText(MARNIE_MCKEEPSAKE.empty)).toBeInTheDocument());
    expect(MARNIE_MCKEEPSAKE.empty).toBe("No keepsakes today? No bones about it \u2014 there\u2019s always another adventure!");
    expect(MARNIE_MCKEEPSAKE.catchphrase).toBe("I\u2019ve got a bone to pick \u2014 and I\u2019ll pay for it!");
  });
});

describe("AC-4: the keepsake pictures", () => {
  it("are listed with the other icons", () => {
    expect(ALL_ICONS).toEqual(expect.arrayContaining(["person-marnie", "item-bone", "item-serpent-scale", "item-tuft-of-fur"]));
  });
});
