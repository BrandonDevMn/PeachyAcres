import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect } from "vitest";
import { OUT_OF_ENERGY_EVENT } from "../../src/energy";

/** DS-20: the button works, sends nothing, and opens "Out of energy" for this much. */
export async function asksForEnergy(button: HTMLElement, need: number) {
  const asked: unknown[] = [];
  const hear = (e: Event) => asked.push((e as CustomEvent).detail);
  window.addEventListener(OUT_OF_ENERGY_EVENT, hear);
  await waitFor(() => expect(button).toBeEnabled());
  const posts = () => (typeof (fetch as { mock?: unknown }).mock === "object" ? (fetch as unknown as { mock: { calls: [string, RequestInit?][] } }).mock.calls.filter(([, init]) => init?.method === "POST").length : 0);
  const before = posts();
  await userEvent.click(button);
  window.removeEventListener(OUT_OF_ENERGY_EVENT, hear);
  expect(asked).toEqual([need]);
  expect(posts()).toBe(before);
}
