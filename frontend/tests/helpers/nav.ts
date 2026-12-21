import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// docs/ux/app-shell.md: Home in the footer, then a row of the ☰ menu on the Crossroads.
export async function viaMenu(label: string) {
  await userEvent.click(screen.getByRole("button", { name: "Home" }));
  await userEvent.click(await screen.findByRole("button", { name: "Menu" }));
  await userEvent.click(within(screen.getByRole("navigation", { name: "Menu" })).getByRole("button", { name: label }));
}
