import { DEFAULT_AVATAR } from "@shared/avatar";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { GuildProfile, GuildView } from "@shared/types";
import type { InventoryItem } from "@shared/items";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { GuildAquariumScreen, GuildMemberScreen, GuildScreen, GuildsScreen } from "../src/components/GuildScreens";
import { BUDDY } from "../src/guilds";
import { setMyTools } from "../src/myTools";
import { TOWN_BIOS } from "../src/menus";
import { openPlace } from "./helpers/nav";

// Covers docs/ux/guilds.md. The rules themselves are in backend/tests/routes/guilds.test.ts.

type Answers = Record<string, (body: never) => Response>;
/** A server from "METHOD /path" to an answer; every change is kept in posts. */
function server(answers: Answers) {
  const posts: { path: string; body: unknown }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const path = url.replace("/api/v1", "").split("?")[0]!;
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    if (init?.method === "POST") posts.push({ path: path.replace("/me/guilds", ""), body });
    const answer = answers[`${init?.method ?? "GET"} ${path}`];
    if (!answer) throw new Error(`unexpected ${init?.method ?? "GET"} ${url}`);
    return answer(body as never);
  }));
  return posts;
}
const refuse = (status: number, code: string, message: string) => () => Response.json({ error: { code, message } }, { status });

const GUILD: GuildView = {
  id: "g1", name: "Peach Pals", master: true, code: "ABCD-EFGH",
  members: [
    { id: "m1", userName: "Wren", avatar: DEFAULT_AVATAR, armor: null, iconId: "fox", level: 5, master: true, you: true },
    { id: "m2", userName: "Goose", avatar: DEFAULT_AVATAR, armor: null, iconId: "frog", level: 2, master: false, you: false },
  ],
  chest: [{ itemId: "gold", quantity: 1500 }, { itemId: "iron-axe", quantity: 2 }],
};
const MEMBER: GuildView = { ...GUILD, master: false, code: undefined, members: GUILD.members.map((m) => ({ ...m, you: !m.you })) };
const LIST = { guilds: [{ id: "g1", name: "Peach Pals", members: 2, master: true }, { id: "g2", name: "Trout Club", members: 1, master: false }], createPrice: 1000 };
const NONE = { guilds: [], createPrice: 1000 };

describe("GUILDUI-1: Buddy's page", () => {
  const show = (answers: Answers, gold = 1500) => {
    const props = { onOpen: vi.fn(), onItems: vi.fn(), onOffline: vi.fn() };
    const posts = server(answers);
    render(<GuildsScreen gold={gold} random={() => 0} {...props} />);
    return { ...props, posts };
  };

  it("Buddy, then your guilds, each opening its own page", async () => {
    const p = show({ "GET /me/guilds": () => Response.json(LIST) });
    expect(await screen.findByTestId("buddy-says")).toHaveTextContent(BUDDY.greetings[0]);
    expect(screen.getByTestId("person-card")).toHaveTextContent("Buddy Upp");
    expect(screen.getByRole("button", { name: /Trout Club/ })).toHaveTextContent("1 member");
    await userEvent.click(screen.getByRole("button", { name: /Peach Pals/ }));
    expect(screen.getByRole("button", { name: /Peach Pals/ })).toHaveTextContent("2 members · You're the guild master");
    expect(p.onOpen).toHaveBeenCalledWith(LIST.guilds[0]);
    expect(TOWN_BIOS.buddy).toContain("forty-one secret handshakes");
  });

  it("GUILDUI-2: joining: the code goes to the server; a wrong one is in Buddy's words", async () => {
    let list: object = NONE;
    let ok = false;
    const p = show({
      "GET /me/guilds": () => Response.json(list),
      "POST /me/guilds/joins": () => (ok ? Response.json(MEMBER, { status: 201 }) : refuse(404, "no_guild", "No guild has that code.")()),
    });
    expect(await screen.findByTestId("buddy-says")).toHaveTextContent(BUDDY.none);
    expect(screen.getByRole("button", { name: "Join" })).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Guild code"), "abcd-efgh");
    await userEvent.click(screen.getByRole("button", { name: "Join" }));
    await waitFor(() => expect(screen.getByTestId("buddy-says")).toHaveTextContent(BUDDY.wrongCode));
    ok = true;
    list = LIST;
    await userEvent.click(screen.getByRole("button", { name: "Join" }));
    await waitFor(() => expect(screen.getByTestId("buddy-says")).toHaveTextContent(BUDDY.joined));
    expect(await screen.findByRole("button", { name: /Peach Pals/ })).toBeInTheDocument();
    expect(p.posts).toEqual([{ path: "/joins", body: { code: "ABCD-EFGH" } }, { path: "/joins", body: { code: "ABCD-EFGH" } }]);
  });

  it("a full guild says so in the server's words", async () => {
    show({ "GET /me/guilds": () => Response.json(NONE), "POST /me/guilds/joins": refuse(409, "guild_full", "That guild is full.") });
    await userEvent.type(await screen.findByLabelText("Guild code"), "ABCD-EFGH{Enter}");
    await waitFor(() => expect(screen.getByTestId("buddy-says")).toHaveTextContent("That guild is full."));
  });

  it("GUILDUI-2: starting one asks first; the Peachies follows", async () => {
    const p = show({ "GET /me/guilds": () => Response.json(LIST), "POST /me/guilds": () => Response.json({ guild: GUILD, items: [{ itemId: "gold", quantity: 500 }] }, { status: 201 }) });
    const button = await screen.findByRole("button", { name: "Start it for 1,000 Peachies" });
    expect(button).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Guild name"), "Peach Pals");
    await userEvent.click(button);
    const dialog = screen.getByRole("dialog", { name: "Start Peach Pals?" });
    expect(dialog).toHaveTextContent("It costs 1,000 Peachies. You'll be the guild master.");
    await userEvent.click(within(dialog).getByRole("button", { name: "Start it" }));
    await waitFor(() => expect(screen.getByTestId("buddy-says")).toHaveTextContent(BUDDY.created));
    expect(p.onItems).toHaveBeenCalledWith([{ itemId: "gold", quantity: 500 }]);
  });

  it("too little Peachies, a refused name, and a server that's down", async () => {
    show({ "GET /me/guilds": () => Response.json(NONE) }, 10);
    expect(await screen.findByRole("button", { name: "You need 1,000 Peachies" })).toBeDisabled();
    document.body.innerHTML = "";
    const p = show({ "GET /me/guilds": () => Response.json(NONE), "POST /me/guilds": refuse(400, "invalid_name", "Please pick a different name") });
    await userEvent.type(await screen.findByLabelText("Guild name"), "Peach Pals");
    await userEvent.click(screen.getByRole("button", { name: "Start it for 1,000 Peachies" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Start it" }));
    expect(await screen.findByText("Please pick a different name")).toBeInTheDocument();
    server({ "GET /me/guilds": () => Response.json(NONE), "POST /me/guilds/joins": () => new Response("", { status: 500 }) });
    await userEvent.type(screen.getByLabelText("Guild code"), "ABCD-EFGH{Enter}");
    await waitFor(() => expect(p.onOffline).toHaveBeenCalled());
  });
});

const tab = async (name: string) => userEvent.click(await screen.findByRole("tab", { name }));

describe("GUILDUI-3 GUILDUI-4 GUILDUI-5: a guild's page", () => {
  const BAG: InventoryItem[] = [{ itemId: "gold", quantity: 40 }, { itemId: "trout", quantity: 12 }];
  const show = (guild: GuildView, answers: Answers = {}, bag = BAG) => {
    const props = { onMember: vi.fn(), onLeft: vi.fn(), onItems: vi.fn(), onOffline: vi.fn(), onToast: vi.fn() };
    const posts = server({ "GET /me/guilds/hall": () => Response.json(guild), ...answers });
    render(<GuildScreen guildId="g1" bag={bag} {...props} />);
    return { ...props, posts };
  };

  it("GUILDUI-8: Chest first, then Members, and Guild for the guild master only", async () => {
    show(GUILD);
    expect((await screen.findAllByRole("tab")).map((t) => t.textContent)).toEqual(["Chest", "Members", "Guild"]);
    expect(screen.getByRole("tab", { name: "Chest" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("button", { name: "Put something in" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Leave guild" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copy" })).not.toBeInTheDocument();
    document.body.innerHTML = "";
    show(MEMBER);
    expect((await screen.findAllByRole("tab")).map((t) => t.textContent)).toEqual(["Chest", "Members"]);
  });

  it("members with who leads and who you are; a tap opens a profile", async () => {
    const p = show(MEMBER);
    await tab("Members");
    const rows = within(await screen.findByRole("list", { name: "Members" })).getAllByRole("listitem");
    expect(rows.map((r) => r.textContent)).toEqual(["WrenLv 5 · Guild master›", "GooseLv 2 · You›"]);
    await userEvent.click(screen.getByRole("button", { name: "Wren, level 5, guild master" }));
    expect(p.onMember).toHaveBeenCalledWith({ id: "m1", name: "Wren" });
    // The master's things aren't there for a member.
    expect(screen.queryByTestId("guild-code")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Remove/ })).not.toBeInTheDocument();
  });

  it("the master copies the code, changes it and removes someone, each asked first", async () => {
    const p = show(GUILD, {
      "POST /me/guilds/codes": () => Response.json({ ...GUILD, code: "WXYZ-2345" }),
      "POST /me/guilds/removals": () => Response.json({ ...GUILD, members: GUILD.members.slice(0, 1), code: "MNPQ-6789" }),
    });
    await tab("Guild");
    expect(screen.getByTestId("guild-code")).toHaveTextContent("ABCD-EFGH");
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, "writeText");
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(write).toHaveBeenCalledWith("ABCD-EFGH");
    await waitFor(() => expect(p.onToast).toHaveBeenCalledWith({ text: "Code copied" }));
    write.mockRejectedValueOnce(new Error("no"));
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(await screen.findByText("Couldn't copy. Press and hold the code instead.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "New code" }));
    await user.click(within(screen.getByRole("dialog", { name: "Get a new code?" })).getByRole("button", { name: "New code" }));
    await waitFor(() => expect(screen.getByTestId("guild-code")).toHaveTextContent("WXYZ-2345"));
    await tab("Members");
    await user.click(screen.getByRole("button", { name: "Remove Goose" }));
    await user.click(within(screen.getByRole("dialog", { name: "Remove Goose?" })).getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(screen.getByTestId("guild-code")).toHaveTextContent("MNPQ-6789"));
    expect(screen.getByRole("heading", { name: "1 member" })).toBeInTheDocument();
    expect(p.posts).toEqual([{ path: "/codes", body: { guildId: "g1" } }, { path: "/removals", body: { guildId: "g1", memberId: "m2" } }]);
  });

  it("taking from the chest: how many, or all", async () => {
    const p = show(MEMBER, { "POST /me/guilds/chest": () => Response.json({ guild: { ...MEMBER, chest: [] }, items: [{ itemId: "gold", quantity: 1540 }] }) });
    await screen.findByRole("button", { name: "Iron Axe, 2" });
    await userEvent.click(screen.getByRole("button", { name: "Peachies, 1500" }));
    const sheet = screen.getByTestId("item-card");
    expect(within(sheet).getByRole("heading", { name: "Peachies ×1,500" })).toBeInTheDocument();
    await userEvent.clear(within(sheet).getByLabelText("How many"));
    expect(within(sheet).getByRole("button", { name: "Take" })).toBeDisabled();
    expect(within(sheet).getByText("1 to 1,500")).toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole("button", { name: "All" }));
    await userEvent.click(within(sheet).getByRole("button", { name: "Take 1,500" }));
    expect(await screen.findByText("The chest is empty.")).toBeInTheDocument();
    expect(p.posts).toEqual([{ path: "/chest", body: { guildId: "g1", move: "take", itemId: "gold", quantity: 1500 } }]);
    expect(p.onItems).toHaveBeenCalledWith([{ itemId: "gold", quantity: 1540 }]);
    expect(p.onToast).toHaveBeenCalledWith({ icon: "/icons/item-gold.png", text: "+1,500 Peachies" });
  });

  it("GUILDUI-7: tools with the same uses left go together: which ones, then how many; Trusty ones aren't offered to put in", async () => {
    const chestTools = [
      { itemId: "iron-axe", id: "old", usesLeft: 40, count: 1, inUse: false },
      { itemId: "iron-axe", id: "full", usesLeft: 250, count: 1, inUse: false },
      { itemId: "iron-axe", id: null, usesLeft: 250, count: 3, inUse: false },
    ];
    const five = { ...MEMBER, chest: [{ itemId: "iron-axe", quantity: 5 }], chestTools } as typeof MEMBER;
    const p = show(five, { "POST /me/guilds/chest": () => Response.json({ guild: five, items: [] }) }, [{ itemId: "axe", quantity: 1 }, { itemId: "stone-axe", quantity: 2 }] as InventoryItem[]);
    const open = async () => userEvent.click(await screen.findByRole("button", { name: "Iron Axe, 5" }));
    await open();
    const rows = () => within(screen.getByRole("list", { name: "Which one" }));
    expect(rows().getAllByRole("listitem").map((r) => r.textContent)).toEqual(["40 of 250 uses left", "250 of 250 uses left ×4"]);
    // One on its own goes on the tap.
    await userEvent.click(rows().getByRole("button", { name: "40 of 250 uses left" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    // Several ask how many, and you can go back.
    await open();
    await userEvent.click(rows().getByRole("button", { name: "250 of 250 uses left ×4" }));
    await userEvent.click(screen.getByRole("button", { name: "Different ones" }));
    await userEvent.click(rows().getByRole("button", { name: "250 of 250 uses left ×4" }));
    await userEvent.clear(screen.getByLabelText("How many"));
    expect(screen.getByRole("button", { name: "Take" })).toBeDisabled();
    await userEvent.type(screen.getByLabelText("How many"), "3");
    await userEvent.click(screen.getByRole("button", { name: "Take 3" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Put something in" }));
    const bag = screen.getByRole("dialog", { name: "From your Bag" });
    expect(within(bag).queryByRole("button", { name: "Trusty Axe, 1" })).not.toBeInTheDocument();
    await userEvent.click(within(bag).getByRole("button", { name: "Stone Axe, 2" }));
    // All the same, one of them in use: straight to how many.
    const sheet = within(await screen.findByRole("dialog", { name: "Stone Axe ×2" }));
    expect(sheet.getByText("150 of 150 uses left ×2")).toBeInTheDocument();
    await userEvent.click(sheet.getByRole("button", { name: "All" }));
    await userEvent.click(sheet.getByRole("button", { name: "Put in 2" }));
    await waitFor(() => expect(p.posts).toHaveLength(3));
    expect(p.posts.map((x) => x.body)).toEqual([
      { guildId: "g1", move: "take", itemId: "iron-axe", quantity: 1, usesLeft: 40, rune: null },
      { guildId: "g1", move: "take", itemId: "iron-axe", quantity: 3, usesLeft: 250, rune: null },
      { guildId: "g1", move: "put", itemId: "stone-axe", quantity: 2, usesLeft: 150, rune: null },
    ]);
  });

  it("MAGIC-7: an enchanted one has a square of its own, and goes with its enchantment", async () => {
    const chestTools = [
      { itemId: "iron-axe", id: "magic", usesLeft: 250, count: 1, inUse: false, rune: "efficiency-1" },
      { itemId: "iron-axe", id: null, usesLeft: 250, count: 2, inUse: false },
    ];
    const three = { ...MEMBER, chest: [{ itemId: "iron-axe", quantity: 3 }], chestTools } as typeof MEMBER;
    const p = show(three, { "POST /me/guilds/chest": () => Response.json({ guild: three, items: [] }) });
    expect(await screen.findByRole("button", { name: "Iron Axe, 2" })).toBeInTheDocument();
    const magic = screen.getByRole("button", { name: "Iron Axe, Efficiency 1, 1" });
    expect(magic.querySelector("img")).toHaveClass("enchanted"); // MAGICUI-5
    await userEvent.click(magic);
    await userEvent.click(screen.getByRole("button", { name: "Take · 250 of 250 uses left" }));
    await waitFor(() => expect(p.posts.map((x) => x.body)).toEqual([{ guildId: "g1", move: "take", itemId: "iron-axe", quantity: 1, usesLeft: 250, rune: "efficiency-1" }]));
  });

  it("GUILDUI-7: with one of a tool, there's nothing to choose", async () => {
    const chestTools = [{ itemId: "iron-axe", id: "old", usesLeft: 40, count: 1, inUse: false }];
    const p = show({ ...MEMBER, chest: [{ itemId: "iron-axe", quantity: 1 }], chestTools } as typeof MEMBER, { "POST /me/guilds/chest": () => Response.json({ guild: { ...MEMBER, chest: [] }, items: [] }) });
    await userEvent.click(await screen.findByRole("button", { name: "Iron Axe, 1" }));
    await userEvent.click(screen.getByRole("button", { name: "Take · 40 of 250 uses left" }));
    await waitFor(() => expect(p.posts.map((x) => x.body)).toEqual([{ guildId: "g1", move: "take", itemId: "iron-axe", quantity: 1, usesLeft: 40, rune: null }]));
  });

  it("putting in from the Bag; someone else got there first shows the server's words", async () => {
    let refused = false;
    const p = show(MEMBER, { "POST /me/guilds/chest": () => (refused ? refuse(409, "not_enough", "You don't have that many.")() : Response.json({ guild: MEMBER, items: [] })) });
    const put = async () => {
      await userEvent.click(await screen.findByRole("button", { name: "Put something in" }));
      await userEvent.click(within(screen.getByRole("dialog", { name: "From your Bag" })).getByRole("button", { name: "Trout, 12, Common" }));
      await userEvent.click(within(await screen.findByRole("dialog", { name: "Trout ×12" })).getByRole("button", { name: "Put in 1" }));
    };
    await put();
    await waitFor(() => expect(p.onToast).toHaveBeenCalledWith({ icon: "/icons/item-trout.png", text: "−1 Trout" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    refused = true;
    await put();
    expect(await screen.findByText("You don't have that many.")).toBeInTheDocument();
  });

  it.each([
    [MEMBER, "You'll need the code to come back."],
    [GUILD, "The longest member becomes the guild master."],
    [{ ...GUILD, members: GUILD.members.slice(0, 1) }, "You're the last one here, so the guild closes and everything in the chest is lost."],
    [{ ...GUILD, members: GUILD.members.slice(0, 1), chest: [] }, "You're the last one here, so the guild closes."],
  ])("leaving says what happens", async (guild, text) => {
    const p = show(guild, { "POST /me/guilds/leaves": () => Response.json(NONE) }, []);
    expect(await screen.findByRole("button", { name: "Put something in" })).toBeDisabled(); // an empty Bag
    await tab("Members");
    await userEvent.click(screen.getByRole("button", { name: "Leave guild" }));
    const dialog = screen.getByRole("dialog", { name: "Leave Peach Pals?" });
    expect(dialog).toHaveTextContent(text);
    await userEvent.click(within(dialog).getByRole("button", { name: "Leave" }));
    await waitFor(() => expect(p.onLeft).toHaveBeenCalled());
  });

  it("a guild you're no longer in goes back to Buddy; a server that's down goes offline", async () => {
    const p = show(GUILD, { "GET /me/guilds/hall": refuse(404, "not_found", "No such guild") });
    await waitFor(() => expect(p.onLeft).toHaveBeenCalled());
    const q = show(GUILD, { "GET /me/guilds/hall": () => new Response("", { status: 500 }) });
    await waitFor(() => expect(q.onOffline).toHaveBeenCalled());
  });
});

describe("GUILDUI-6: a member's profile", () => {
  const THEM: GuildProfile = {
    you: false, userName: "Goose", avatar: DEFAULT_AVATAR, armor: null, iconId: "frog", level: 2, dayCount: 9, plots: 1, barns: 1, cows: 4, coops: 0, chickens: 0, dogs: 1,
    farm: { name: "Goose Farm", iconId: "cottage" },
    skills: [{ skill: "fishing", level: 3, xp: 1, xpToNext: 30, chance: 52 }],
    items: [{ itemId: "gold", quantity: 12 }],
  };
  const show = (answer: () => Response, bag: InventoryItem[] = [], gift: () => Response = refuse(500, "x", "x")) => {
    const props = { bag, onLeft: vi.fn(), onItems: vi.fn(), onToast: vi.fn(), onOffline: vi.fn() };
    const calls = server({ "GET /me/guilds/profile": answer, "POST /me/guilds/gifts": gift });
    render(<GuildMemberScreen guildId="g1" memberId="m2" {...props} />);
    return { ...props, calls };
  };

  it("GUILDUI-9, GUILD-10: Send a gift, something from the Bag and how many; no Trusty tools or Medals (GUILD-11)", async () => {
    const after = [{ itemId: "gold", quantity: 7 }];
    const p = show(() => Response.json(THEM), [{ itemId: "gold", quantity: 12 }, { itemId: "axe", quantity: 1 }, { itemId: "gold-medal-1", quantity: 1 }], () => Response.json({ items: after }, { status: 201 }));
    await userEvent.click(await screen.findByRole("button", { name: "Send a gift" }));
    const pick = within(screen.getByRole("dialog", { name: "A gift for Goose" }));
    expect(pick.queryByRole("button", { name: /^(Trusty Axe|Gold Community Medal)/ })).not.toBeInTheDocument();
    await userEvent.click(pick.getByRole("button", { name: "Peachies, 12" }));
    const box = screen.getByRole("textbox");
    await userEvent.clear(box);
    await userEvent.type(box, "5");
    await userEvent.click(screen.getByRole("button", { name: "Send 5" }));
    await waitFor(() => expect(p.onToast).toHaveBeenCalledWith({ icon: "/icons/item-gold.png", text: "Sent Goose 5 Peachies" }));
    expect(p.onItems).toHaveBeenCalledWith(after);
    expect(p.calls.at(-1)!.body).toEqual({ guildId: "g1", memberId: "m2", itemId: "gold", quantity: 5 });
  });

  it("GUILDUI-9: a tool says which one, a refusal shows the server's words, and there's none for yourself", async () => {
    setMyTools([{ itemId: "iron-axe", id: "a", usesLeft: 40, count: 1, inUse: false, rune: "luck-1" }]);
    const p = show(() => Response.json(THEM), [{ itemId: "iron-axe", quantity: 1 }], refuse(409, "not_enough", "You don't have that many."));
    await userEvent.click(await screen.findByRole("button", { name: "Send a gift" }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "A gift for Goose" })).getByRole("button", { name: /Iron Axe, Luck 1/ }));
    await userEvent.click(within(screen.getByTestId("item-card")).getByRole("button", { name: /^Send/ }));
    expect(await screen.findByText("You don't have that many.")).toBeInTheDocument();
    expect(p.calls.at(-1)!.body).toMatchObject({ itemId: "iron-axe", quantity: 1, usesLeft: 40, rune: "luck-1" });
    setMyTools(null);
  });

  it("GUILDUI-9: nothing to send yourself", async () => {
    show(() => Response.json({ ...THEM, you: true }), [{ itemId: "gold", quantity: 12 }]);
    expect(await screen.findByText("Goose")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send a gift" })).not.toBeInTheDocument();
  });

  it("Farmer has the card, skills and Bag, only to look at (INV-8); Farm has the farm and what's on it", async () => {
    show(() => Response.json(THEM));
    expect(await screen.findByText("Goose")).toBeInTheDocument();
    expect(screen.getAllByRole("tab").map((t) => [t.textContent, t.getAttribute("aria-selected")])).toEqual([["Farmer", "true"], ["Farm", "false"]]);
    expect(screen.getByText("Level 2")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Skills" })).toHaveTextContent("Fishing · 3");
    expect(screen.queryByRole("region", { name: "Goose Farm" })).not.toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("list", { name: "Their Bag" })).getByRole("button", { name: "Peachies, 12" }));
    expect(within(screen.getByRole("dialog", { name: "Peachies ×12" })).getAllByRole("button").map((b) => b.textContent)).toEqual(["Close"]);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await tab("Farm");
    expect(within(screen.getByRole("region", { name: "Goose Farm" })).getAllByRole("listitem").map((l) => l.textContent)).toEqual(["Day 10 on the farm", "1 plot", "1 barn · 4 cows", "0 coops · 0 chickens", "1 dog"]);
    expect(screen.queryByRole("list", { name: "Their Bag" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Visit aquarium" })).not.toBeInTheDocument(); // none built
  });

  it("no farm yet, an empty Bag, and someone who left", async () => {
    show(() => Response.json({ ...THEM, farm: null, items: [] }));
    expect(await screen.findByText("Nothing in it.")).toBeInTheDocument();
    await tab("Farm");
    expect(screen.getByText("No farm yet")).toBeInTheDocument();
    const p = show(refuse(404, "not_found", "No such member"));
    await waitFor(() => expect(p.onLeft).toHaveBeenCalled());
  });
});

describe("GUILDUI-10: a guildmate's aquarium", () => {
  const TANK = { name: "Goose", capacity: 10, fish: [{ id: "a", itemId: "trout" as const }, { id: "b", itemId: "aurora-ray" as const }] };

  it("only to look at: the count, the tank and what a fish is, with nothing to add or take", async () => {
    render(<GuildAquariumScreen tank={TANK} />);
    expect(screen.getByText("2 of 10 fish")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Goose's aquarium, with 1 Trout, 1 Aurora Ray" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Add|Remove/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "About Aurora Ray" }));
    expect(within(screen.getByRole("dialog", { name: "Aurora Ray" })).getAllByRole("button").map((b) => b.textContent)).toEqual(["Close"]);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Full screen" }));
    expect(screen.getByRole("dialog", { name: "Goose's aquarium, full screen" })).toBeInTheDocument();
  });
});

describe("TOWN-1, GUILDUI-1: from the launcher and back", () => {
  it("Join the Club, a guild, a member, and Back each time", async () => {
    server({
      "GET /me": () => Response.json({ signedIn: true }),
      "GET /me/character": () => Response.json({ character: { userName: "Wren", iconId: "fox", stats: { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } }, date: { dayCount: 0, year: 1, month: "sprong", day: 1 } } }),
      "GET /me/farm": () => Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } }),
      "GET /me/inventory": () => Response.json({ items: [] }),
      "GET /health": () => Response.json({ ok: true, db: true }),
      "GET /me/guilds": () => Response.json(LIST),
      "GET /me/guilds/hall": () => Response.json(GUILD),
      "GET /me/guilds/profile": () => Response.json({ userName: "Goose", avatar: DEFAULT_AVATAR, armor: null, iconId: "frog", level: 2, dayCount: 0, plots: 1, barns: 0, cows: 0, coops: 0, chickens: 0, dogs: 0, farm: null, skills: [], items: [], aquarium: { capacity: 10, fish: [{ id: "a", itemId: "trout" }] } }),
    });
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Join the Club, Guild hall");
    const title = (name: string) => within(screen.getByRole("banner")).findByRole("heading", { name });
    await title("Join the Club");
    await userEvent.click(await screen.findByRole("button", { name: /Peach Pals/ }));
    await title("Peach Pals");
    await tab("Members");
    await userEvent.click(await screen.findByRole("button", { name: "Goose, level 2" }));
    await title("Goose");
    // GUILDUI-10: their aquarium, and back to the Farm tab.
    await tab("Farm");
    await userEvent.click(screen.getByRole("button", { name: "Visit aquarium" }));
    await title("Goose's aquarium");
    expect(screen.getByText("1 of 10 fish")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Back to their profile" }));
    await title("Goose");
    expect(await screen.findByRole("tab", { name: "Farm" })).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByRole("button", { name: "Back to the guild" }));
    await title("Peach Pals");
    // GUILDUI-8: back where they were.
    expect(await screen.findByRole("tab", { name: "Members" })).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByRole("button", { name: "Back to Join the Club" }));
    await title("Join the Club");
    await userEvent.click(await screen.findByRole("button", { name: /Peach Pals/ }));
    expect(await screen.findByRole("tab", { name: "Chest" })).toHaveAttribute("aria-selected", "true");
  });
});
