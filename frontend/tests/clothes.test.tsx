import { DEFAULT_AVATAR } from "@shared/avatar";
import type { InventoryItem } from "@shared/items";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OutfitContext, useSpare } from "../src/components/AvatarScenes";
import BagScreen from "../src/components/BagScreen";
import GiftSheet from "../src/components/GiftSheet";

// Covers docs/ux/avatar.md AVATAR-28: clothes in the Bag, and what's worn staying there.

afterEach(() => vi.unstubAllGlobals());

const clothes = (...items: [InventoryItem["itemId"], number][]) => items.map(([itemId, quantity]) => ({ itemId, quantity }));
function bag(items: InventoryItem[]) {
  const sent: unknown[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/discards")) {
      sent.push(JSON.parse(String(init!.body)));
      return Response.json({ itemId: "boots", quantity: 1, items: clothes(["boots", 1]) });
    }
    return Response.json({ items });
  }));
  render(
    <OutfitContext.Provider value={DEFAULT_AVATAR}>
      <BagScreen initialItems={items} onOffline={() => {}} />
    </OutfitContext.Provider>,
  );
  return sent;
}

describe("AVATAR-28: clothes in the Bag", () => {
  it("under their own chip, with the wardrobe's pictures, and where to put them on", async () => {
    bag(clothes(["stone", 3], ["raincoat", 1], ["boots", 1]));
    await userEvent.click(screen.getByRole("button", { name: "Clothes" }));
    const coat = screen.getByRole("button", { name: /^Raincoat/ });
    expect(coat.querySelector("img")).toHaveAttribute("src", "/avatar/top/raincoat-icon.webp");
    expect(screen.queryByRole("button", { name: "Stone, 3" })).not.toBeInTheDocument();
    await userEvent.click(coat);
    const card = await screen.findByTestId("item-card");
    expect(card).toHaveTextContent("Put it on in Profile, under Wardrobe");
    expect(within(card).queryByText("You're wearing it")).not.toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Throw away" })).toBeEnabled();
  });

  it("the last one of something worn says so, and can't be thrown away", async () => {
    bag(clothes(["boots", 1]));
    await userEvent.click(screen.getByRole("button", { name: /^Boots/ }));
    const card = await screen.findByTestId("item-card");
    expect(card).toHaveTextContent("You're wearing it");
    expect(within(card).queryByRole("button", { name: /Throw away/ })).not.toBeInTheDocument();
  });

  it("a spare one can", async () => {
    const sent = bag(clothes(["boots", 2]));
    await userEvent.click(screen.getByRole("button", { name: /^Boots/ }));
    await userEvent.click(within(await screen.findByTestId("item-card")).getByRole("button", { name: "Throw away" }));
    const asking = screen.getByRole("dialog", { name: "Throw away 1 Boots?" });
    await userEvent.click(within(asking).getByRole("button", { name: "Throw away" }));
    await waitFor(() => expect(sent).toEqual([{ itemId: "boots", quantity: 1 }]));
  });
});

describe("AVATAR-28: giving clothes", () => {
  it("what's worn isn't offered, and a spare is, one fewer than there are", async () => {
    render(
      <OutfitContext.Provider value={DEFAULT_AVATAR}>
        <GiftSheet guildId="g" memberId="m" name="Goose" bag={clothes(["overalls", 1], ["boots", 3], ["heels", 1])} onOffline={() => {}} />
      </OutfitContext.Provider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Send a gift" }));
    const pick = within(screen.getByRole("dialog", { name: "A gift for Goose" }));
    expect(pick.queryByRole("button", { name: /^Overalls/ })).not.toBeInTheDocument();
    expect(pick.getByRole("button", { name: "Boots, 2" })).toBeInTheDocument();
    expect(pick.getByRole("button", { name: "Heels, 1" })).toBeInTheDocument();
  });

  it("goes by the outfit saved, not the starter clothes", () => {
    const seen: InventoryItem[][] = [];
    const Spare = () => {
      seen.push(useSpare(clothes(["boots", 1], ["heels", 1])));
      return null;
    };
    render(
      <OutfitContext.Provider value={{ ...DEFAULT_AVATAR, shoes: "heels" }}>
        <Spare />
      </OutfitContext.Provider>,
    );
    expect(seen.at(-1)).toEqual(clothes(["boots", 1]));
  });
});
