import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Filling in a name-and-picture card (PLAYER-16) the way a player does: pencil, popup, Save.

const dialogGone = () => waitFor(() => { if (screen.queryByRole("dialog")) throw new Error("the popup is still open"); });
export const openPicture = async (title = "Choose a picture") => {
  await userEvent.click(await screen.findByRole("button", { name: title }));
  return screen.getByRole("dialog", { name: title });
};
export const openName = async (title = "Choose a name") => {
  await userEvent.click(await screen.findByRole("button", { name: title }));
  return screen.getByRole("dialog", { name: title });
};
export async function pickPicture(label: string, title?: string) {
  const popup = await openPicture(title);
  await userEvent.click(within(popup).getByRole("button", { name: label }));
  await userEvent.click(within(popup).getByRole("button", { name: "Save" }));
  await dialogGone();
}
/** Types a name and saves it; the box is emptied first. */
export async function typeName(name: string, title?: string) {
  const popup = await openName(title);
  const box = within(popup).getByRole("textbox");
  await userEvent.clear(box);
  await userEvent.type(box, name);
  await userEvent.click(within(popup).getByRole("button", { name: "Save" }));
  await dialogGone();
}
