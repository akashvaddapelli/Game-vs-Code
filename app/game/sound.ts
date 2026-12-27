// The small part of the sound system that ships with the first page.
// The sounds themselves (synth.ts) are downloaded after the start button.
import type { SoundName } from "./synth";

type Settings = { volume: number; muted: boolean };

const DEFAULTS: Settings = { volume: 0.7, muted: false };
const KEY = "code-kitchen-sound";

let settings = DEFAULTS;
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let synth: ReturnType<typeof import("./synth").createSynth> | null = null;
let wantAmbience = false;
let stopAmbience: (() => void) | null = null;
const listeners = new Set<() => void>();

const applyVolume = () => {
  if (master) master.gain.value = settings.muted ? 0 : settings.volume;
};

const applyAmbience = () => {
  if (!synth) return;
  if (wantAmbience && !stopAmbience) stopAmbience = synth.ambience();
  if (!wantAmbience && stopAmbience) {
    stopAmbience();
    stopAmbience = null;
  }
};

const wake = () => {
  if (ctx && !document.hidden && ctx.state !== "running") void ctx.resume();
};

/** Must be called from a tap or click: browsers (iOS Safari above all) require it. */
export function unlockSound() {
  if (ctx) return wake();
  if (typeof AudioContext === "undefined") return;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (saved) settings = { ...DEFAULTS, ...saved };
  } catch {
    // Private browsing can block storage; the defaults are fine.
  }
  ctx = new AudioContext();
  void ctx.resume();
  master = ctx.createGain();
  // The compressor stops overlapping sounds from distorting.
  master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
  applyVolume();
  listeners.forEach((l) => l());

  // Silence in a background tab; wake again on return or the next tap.
  document.addEventListener("visibilitychange", () => (document.hidden ? void ctx?.suspend() : wake()));
  document.addEventListener("pointerdown", wake);
  document.addEventListener("keydown", wake);

  void import("./synth").then((m) => {
    synth = m.createSynth(ctx!, master!);
    applyAmbience();
  });
}

export function play(name: SoundName, delay = 0) {
  // Nothing is queued while audio is paused, so there is no burst on return.
  if (synth && ctx?.state === "running" && !settings.muted) synth.play(name, delay);
}

/** Routes a voice clip through the master volume, so it follows the volume slider and mute like every other sound. */
export function connectVoice(el: HTMLAudioElement) {
  if (ctx && master) ctx.createMediaElementSource(el).connect(master);
  else el.volume = settings.muted ? 0 : settings.volume;
}

export function setAmbience(on: boolean) {
  wantAmbience = on;
  applyAmbience();
}

export function setSound(change: Partial<Settings>) {
  settings = { ...settings, ...change };
  applyVolume();
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Not saved; still applies for this visit.
  }
  listeners.forEach((l) => l());
}

export const soundStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  get: () => settings,
  getDefault: () => DEFAULTS,
};
