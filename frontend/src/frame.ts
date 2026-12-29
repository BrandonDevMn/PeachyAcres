import { createContext, useContext, useSyncExternalStore } from "react";
import { readPhone, writePhone } from "./phoneStore";

// The two layouts and the frame they're drawn in, docs/ux/layouts.md (LAYOUT): how big it is, and where pop-ups and
// full-screen games are drawn. components/Frame.tsx measures the screen and draws it.

export type Layout = "vertical" | "horizontal";
/** LAYOUT-3: what Settings says. */
export type LayoutChoice = "auto" | Layout;

/** LAYOUT-1: the size each layout is drawn at, in points, before it grows or shrinks to fit. */
export const VERTICAL = { width: 440, height: 782 };
export const HORIZONTAL = { width: 640, height: 400 };
/** LAYOUT-2: an upright phone, where the vertical layout simply fills the screen. */
const PHONE_UNDER = 600;
const PHONE_FROM = 560;

export interface Room {
  width: number;
  height: number;
  /** The clock, the island and the home indicator: a frame stays clear of them. */
  safe: { top: number; right: number; bottom: number; left: number };
}
export interface Fit {
  width: number;
  height: number;
  scale: number;
  left: number;
  top: number;
}
export interface View {
  layout: Layout;
  /** The game's frame; null when it fills the screen as it is. */
  main: Fit | null;
  /** LAYOUT-6: the same for a game that fills the screen, always vertical. */
  tall: Fit | null;
}

function fit(size: { width: number; height: number }, { width, height, safe }: Room): Fit {
  const wide = width - safe.left - safe.right;
  const high = height - safe.top - safe.bottom;
  const scale = Math.max(0.1, Math.min(wide / size.width, high / size.height));
  return { ...size, scale, left: safe.left + (wide - size.width * scale) / 2, top: safe.top + (high - size.height * scale) / 2 };
}

export function viewFor(room: Room, choice: LayoutChoice): View {
  const upright = room.height >= room.width;
  const layout = choice === "auto" ? (upright ? "vertical" : "horizontal") : choice;
  const tall = upright && room.width < PHONE_UNDER && room.height >= PHONE_FROM ? null : fit(VERTICAL, room);
  return { layout, tall, main: layout === "vertical" ? tall : fit(HORIZONTAL, room) };
}

const CHOICE = "layout";
export function layoutChoice(): LayoutChoice {
  const kept = readPhone<unknown>(CHOICE);
  return kept === "vertical" || kept === "horizontal" ? kept : "auto";
}

const NO_SAFE = { top: 0, right: 0, bottom: 0, left: 0 };
let room: Room | null = null;
let view: View | null = null;
const hosts: Partial<Record<Host, HTMLElement>> = {};
const listeners = new Set<() => void>();
const tellAll = () => {
  for (const tell of [...listeners]) tell();
};
const listen = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};

export function setLayoutChoice(choice: LayoutChoice): void {
  writePhone(CHOICE, choice === "auto" ? null : choice);
  view = null;
  tellAll();
}
export const useLayoutChoice = (): LayoutChoice => useSyncExternalStore(listen, layoutChoice);

/** The screen as just measured; null forgets it. */
export function setRoom(next: Room | null): void {
  if (JSON.stringify(next) === JSON.stringify(room)) return;
  room = next;
  view = null;
  tellAll();
}
const now = (): View => (view ??= viewFor(room ?? { width: window.innerWidth, height: window.innerHeight, safe: NO_SAFE }, layoutChoice()));
export const useView = (): View => useSyncExternalStore(listen, now);

/** Where things over the page are drawn: pop-ups, what fills the screen, or a game that takes the whole of it (LAYOUT-10). */
export type Host = "pops" | "tall" | "whole";
export function setHost(which: Host, el: HTMLElement | null): void {
  if (el) hosts[which] = el;
  else delete hosts[which];
  tellAll();
}
/** Inside something that fills the screen, so its own pop-ups are drawn over it. */
export const InHost = createContext<Host>("pops");
/** For createPortal: the end of the frame, or of the document when there's no frame. */
export function useHost(tall = false): HTMLElement {
  const inside = useContext(InHost);
  return useNamedHost(tall && inside === "pops" ? "tall" : inside);
}
export function useNamedHost(which: Host): HTMLElement {
  return useSyncExternalStore(listen, () => hosts[which] ?? document.body);
}

/** How much bigger or smaller than its own points something is on the screen: a finger's way is divided by it. */
export const scaleOf = (el: Element | null | undefined): number => Number(el?.closest<HTMLElement>("[data-scale]")?.dataset.scale) || 1;
