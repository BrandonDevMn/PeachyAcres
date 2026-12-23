import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// docs/ux/app-shell.md SHELL-14: the launcher button in the footer, then a tile.
export async function openPlace(label: string | RegExp) {
  await userEvent.click(await screen.findByRole("button", { name: "Open places" }));
  // A building's tile shows once the game knows there is one (SHELL-17).
  await userEvent.click(await within(screen.getByRole("dialog", { name: "Places" })).findByRole("button", { name: label }));
}

// SHELL-14: the launcher's Town tiles, in the town's order (TOWN-1).
export async function townTiles() {
  await userEvent.click(await screen.findByRole("button", { name: "Open places" }));
  return within(screen.getByRole("region", { name: "Town" })).getAllByRole("button");
}

// docs/ux/town-screens.md TOWNUI-7: a town page's tab.
export async function openTab(name: string) {
  await userEvent.click(await screen.findByRole("tab", { name }));
}
