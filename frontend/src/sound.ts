import type { StageSkill } from "@shared/types";
import { type SwitchId, isOn, onSwitch } from "./switches";

// Sounds and music, docs/ux/misc.md (MISC-12 to MISC-16). The files are made by scripts/make-sounds.py. Web Audio, not <audio>:
// it can loop with no gap, plays at once, and shows no player on the lock screen. Whatever fails is skipped, quietly.

export type SoundName = StageSkill | "sword" | "dice";
const NAMES: readonly SoundName[] = ["fishing", "mining", "foraging", "sword", "dice"];
const fileOf = (name: string) => `/sounds/${name}.mp3`;
/** The file has a little of the loop before and after it, so any one length of it from inside joins up (make-sounds.py). */
export const MUSIC = { file: fileOf("peach-porch"), from: 0.25, length: (160 * 60) / 88 } as const;
/** Claude's picks: the tune well under the sounds. */
export const SOUND_VOLUME = 0.8;
export const MUSIC_VOLUME = 0.3;
/** A sound that would come later than this after its tap isn't played. */
const TOO_LATE_MS = 500;

let context: AudioContext | null = null;
let running = false;
const files = new Map<string, Promise<AudioBuffer | null>>();
let music: AudioBufferSourceNode | null = null;
let musicWanted = false;

const onScreen = () => document.visibilityState === "visible";
const wants = (id: SwitchId) => running && isOn(id);

function audio(): AudioContext | null {
  if (context || typeof AudioContext === "undefined") return context;
  try {
    // MISC-15: silent with the phone on silent, and alongside whatever else is playing.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "ambient";
    context = new AudioContext();
  } catch {
    context = null;
  }
  return context;
}

/** MISC-16: read once, when it's first wanted; one that failed is tried again next time. */
function load(file: string): Promise<AudioBuffer | null> {
  const kept = files.get(file);
  if (kept) return kept;
  const reading = fetch(file)
    .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(String(res.status)))))
    .then((bytes) => audio()!.decodeAudioData(bytes))
    .catch(() => {
      files.delete(file);
      return null;
    });
  files.set(file, reading);
  return reading;
}

function play(at: AudioContext, buffer: AudioBuffer, volume: number): AudioBufferSourceNode {
  const source = at.createBufferSource();
  source.buffer = buffer;
  const gain = at.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(at.destination);
  return source;
}

async function startMusic(at: AudioContext): Promise<void> {
  if (musicWanted) return;
  musicWanted = true;
  const buffer = await load(MUSIC.file);
  if (!buffer) musicWanted = false; // the next tap tries again
  if (!buffer || !wants("music") || music) return;
  music = play(at, buffer, MUSIC_VOLUME);
  music.loop = true;
  music.loopStart = MUSIC.from;
  music.loopEnd = MUSIC.from + MUSIC.length;
  music.start(0, MUSIC.from);
}
function stopMusic(): void {
  musicWanted = false;
  music?.stop();
  music = null;
  files.delete(MUSIC.file); // it's big once unpacked
}

/** Does what the switches and the screen say now. */
function follow(): void {
  if (!wants("music")) stopMusic();
  if (!wants("sounds") && !wants("music")) {
    context?.suspend().catch(() => {});
    return;
  }
  const at = audio();
  if (!at) return;
  if (!onScreen()) {
    at.suspend().catch(() => {});
    return;
  }
  // Until the first tap the phone keeps it waiting (MISC-14); every tap comes by here.
  if (at.state !== "running") at.resume().catch(() => {});
  if (wants("sounds")) for (const name of NAMES) void load(fileOf(name));
  if (wants("music")) void startMusic(at);
}

/** Listens for as long as the game runs; the answer stops it. */
export function startSound(): () => void {
  running = true;
  follow();
  const off = onSwitch(follow);
  document.addEventListener("visibilitychange", follow);
  document.addEventListener("click", follow, true);
  return () => {
    running = false;
    off();
    document.removeEventListener("visibilitychange", follow);
    document.removeEventListener("click", follow, true);
    follow();
  };
}

/** MISC-13. */
export async function playSound(name: SoundName): Promise<void> {
  if (!wants("sounds") || !onScreen()) return;
  const at = audio();
  if (!at) return;
  const asked = performance.now();
  const buffer = await load(fileOf(name));
  if (!buffer || !wants("sounds") || !onScreen() || performance.now() - asked > TOO_LATE_MS) return;
  play(at, buffer, SOUND_VOLUME).start();
}

/** For tests: as if the game had just been opened. */
export function forgetSound(): void {
  stopMusic();
  files.clear();
  context = null;
}
