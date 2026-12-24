import { existsSync } from "node:fs";
import { join } from "node:path";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SettingsScreen from "../src/components/SettingsScreen";
import { MUSIC, MUSIC_VOLUME, SOUND_VOLUME, forgetSound, playSound, startSound } from "../src/sound";
import { handleRequest } from "../src/sw/logic";
import { isOn, setOn } from "../src/switches";
import { makeCaches } from "./helpers/fakeCaches";

// Covers docs/ux/misc.md MISC-12, MISC-14 and MISC-16, and MISC-13's rules for one sound (the screens' part is in
// sound-actions.test.tsx). MISC-15 is for the phone.

type Source = { file: string; volume: number; loop: boolean; loopStart: number; loopEnd: number; started?: number; stopped?: boolean };
let sources: Source[];
let contexts: { state: string }[];
let allowed: boolean; // whether the phone lets sound start yet
let fetched: string[];
let broken: Set<string>;
let stop: () => void = () => {};
const settled = () => new Promise((r) => setTimeout(r, 5));
const playing = () => sources.filter((s) => s.started !== undefined && !s.stopped);

class FakeContext {
  state = "suspended";
  destination = {};
  constructor() {
    contexts.push(this);
  }
  resume = async () => void (allowed && (this.state = "running"));
  suspend = async () => void (this.state = "suspended");
  decodeAudioData = async (bytes: ArrayBuffer) => ({ file: new TextDecoder().decode(bytes) });
  createGain = () => ({ gain: { value: 1 }, connect: () => {} });
  createBufferSource = () => {
    const s = { loop: false, loopStart: 0, loopEnd: 0, volume: 0 } as Source & Record<string, unknown>;
    Object.defineProperty(s, "buffer", { set: (b: { file: string }) => void (s.file = b.file) });
    s.connect = (gain: { gain: { value: number } }) => ((s.volume = gain.gain.value), gain);
    s.start = (_at = 0, from = 0) => void (s.started = from as number);
    s.stop = () => void (s.stopped = true);
    sources.push(s);
    return s;
  };
}
const show = (state: "visible" | "hidden") => {
  Object.defineProperty(document, "visibilityState", { configurable: true, value: state });
  document.dispatchEvent(new Event("visibilitychange"));
};

beforeEach(() => {
  sources = [];
  contexts = [];
  fetched = [];
  broken = new Set();
  allowed = true;
  vi.stubGlobal("AudioContext", FakeContext);
  vi.stubGlobal("fetch", vi.fn(async (url: string) => (fetched.push(url), broken.has(url) ? new Response("", { status: 404 }) : new Response(url))));
});
afterEach(() => {
  stop();
  stop = () => {};
  forgetSound();
  Reflect.deleteProperty(document, "visibilityState");
  Reflect.deleteProperty(navigator, "audioSession");
});

describe("MISC-12: the switches", () => {
  it("both off at first, each on its own, at once and remembered", async () => {
    stop = startSound();
    render(<SettingsScreen names={{ farmer: "Wren", farm: "Wren Farm" }} onFarmers={() => {}} onDeleted={() => {}} onOffline={() => {}} />);
    const music = screen.getByRole("switch", { name: "Music" });
    const sounds = screen.getByRole("switch", { name: "Sounds" });
    expect(music).not.toBeChecked();
    expect(sounds).not.toBeChecked();
    expect(sounds).toHaveAccessibleDescription("When you fish, mine, forage, swing a sword or roll dice.");
    await userEvent.click(music);
    await act(settled);
    expect([isOn("music"), isOn("sounds")]).toEqual([true, false]);
    expect(playing().map((s) => s.file)).toEqual([MUSIC.file]);
    await userEvent.click(music);
    expect(playing()).toEqual([]);
    expect(contexts[0]!.state).toBe("suspended");
  });
});

describe("MISC-13: a sound", () => {
  it("plays with Sounds on, over and over, and not with it off", async () => {
    stop = startSound();
    await playSound("mining");
    expect([sources, contexts, fetched]).toEqual([[], [], []]);
    setOn("sounds", true);
    await playSound("mining");
    await playSound("mining");
    expect(playing().map((s) => [s.file, s.volume, s.loop])).toEqual(Array(2).fill(["/sounds/mining.mp3", SOUND_VOLUME, false]));
    setOn("sounds", false);
    await playSound("mining");
    expect(sources).toHaveLength(2);
  });

  it("not off the screen, and not long after its tap", async () => {
    stop = startSound();
    setOn("sounds", true);
    await settled();
    show("hidden");
    await playSound("sword");
    show("visible");
    const times = [0, 900];
    vi.spyOn(performance, "now").mockImplementation(() => times.shift() ?? 900);
    await playSound("sword");
    expect(sources).toEqual([]);
  });
});

describe("MISC-14: music", () => {
  it("one tune, quieter than the sounds, looping from inside the file", async () => {
    setOn("music", true);
    stop = startSound();
    await settled();
    document.body.click();
    await settled();
    expect(sources).toEqual([expect.objectContaining({ file: MUSIC.file, volume: MUSIC_VOLUME, loop: true, loopStart: 0.25, started: 0.25 })]);
    expect(sources[0]!.loopEnd - sources[0]!.loopStart).toBeCloseTo(109.0909, 3);
    expect(MUSIC_VOLUME).toBeLessThan(SOUND_VOLUME);
  });

  it("waits for a tap when the phone wants one, stops off the screen and goes on when it's back", async () => {
    allowed = false;
    setOn("music", true);
    stop = startSound();
    await settled();
    expect(contexts[0]!.state).toBe("suspended");
    allowed = true;
    document.body.click();
    await settled();
    expect(contexts[0]!.state).toBe("running");
    show("hidden");
    await settled();
    expect(contexts[0]!.state).toBe("suspended");
    show("visible");
    await settled();
    expect(contexts[0]!.state).toBe("running");
    expect(playing()).toHaveLength(1);
  });

  it("ends with the game", async () => {
    setOn("music", true);
    startSound()();
    await settled();
    expect(playing()).toEqual([]);
  });
});

describe("MISC-16: only what's wanted, and never a fuss", () => {
  it("nothing is read until a switch is on, then only its own, once", async () => {
    stop = startSound();
    document.body.click();
    await settled();
    expect(fetched).toEqual([]);
    setOn("sounds", true);
    document.body.click();
    await settled();
    expect(fetched.sort()).toEqual(["dice", "fishing", "foraging", "mining", "sword"].map((n) => `/sounds/${n}.mp3`));
    for (const file of [...fetched, MUSIC.file]) expect(existsSync(join(__dirname, "../public", file))).toBe(true);
  });

  it("one that can't load is skipped and tried again later", async () => {
    broken.add("/sounds/fishing.mp3").add(MUSIC.file);
    setOn("sounds", true);
    setOn("music", true);
    stop = startSound();
    await settled();
    await playSound("fishing");
    expect(sources).toEqual([]);
    broken.clear();
    document.body.click();
    await settled();
    await playSound("fishing");
    expect(playing().map((s) => s.file)).toEqual([MUSIC.file, "/sounds/fishing.mp3"]);
  });

  it("a phone with no Web Audio, or that refuses it, stays quiet; one with audio sessions is asked to share", async () => {
    vi.stubGlobal("AudioContext", undefined);
    setOn("sounds", true);
    stop = startSound();
    await playSound("sword");
    vi.stubGlobal("AudioContext", class { constructor() { throw new Error("no"); } });
    await playSound("sword");
    expect(sources).toEqual([]);
    Object.defineProperty(navigator, "audioSession", { configurable: true, value: { type: "auto" } });
    vi.stubGlobal("AudioContext", FakeContext);
    await playSound("sword");
    expect((navigator as unknown as { audioSession: { type: string } }).audioSession.type).toBe("ambient");
    expect(playing()).toHaveLength(1);
  });

  it("kept on the phone like the icons", async () => {
    const caches = makeCaches();
    const fetch = vi.fn(async () => new Response("x", { headers: { "Content-Type": "audio/mpeg" } }));
    const ask = () => handleRequest(new Request("https://peachy.test/sounds/sword.mp3"), { caches, fetch });
    await ask();
    await ask();
    expect(fetch).toHaveBeenCalledOnce();
  });
});
