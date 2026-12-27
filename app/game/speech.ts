// Spoken lines for the characters: pre-generated neural-voice MP3s in public/voices/<speaker>/<slug>.mp3
// (made by scripts/generate-voices.py), so every player hears the same voices on any browser or device.
// Text still appears in the speech bubbles; this only says the same words aloud.
// Playback goes through the game's master volume (sound.ts), so volume and mute work like the other sounds.
import { connectVoice, soundStore } from "./sound";

export type Speaker = "girl" | "waiter" | "chef" | "manager";

const GAP = 150; // ms of quiet between two lines in a conversation

/** Must match slug() in scripts/generate-voices.py. */
const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const voiceUrl = (who: Speaker, text: string) => `/voices/${who}/${slug(text)}.mp3`;

type Job = { text: string; who: Speaker };
const queue: Job[] = [];
let current: HTMLAudioElement | null = null;
let busy = false; // a line or the gap after it is in progress
let held = false;
let gapTimer: number | undefined;
let hooked = false;

const finish = () => {
  if (!busy) return; // already cancelled
  current = null;
  gapTimer = window.setTimeout(() => {
    busy = false;
    speakNext();
  }, GAP);
};

const speakNext = () => {
  if (busy || held) return;
  const job = queue.shift();
  if (!job) return;
  const { volume, muted } = soundStore.get();
  if (muted || volume === 0) {
    queue.length = 0;
    return;
  }
  busy = true;
  const audio = new Audio(voiceUrl(job.who, job.text));
  current = audio;
  connectVoice(audio); // volume and mute come from the master gain
  audio.onended = finish;
  audio.onerror = () => {
    console.warn(`No voice file for "${job.text}" (${job.who}). Run scripts/generate-voices.py.`);
    finish();
  };
  audio.play().catch(finish);
};

const clearAll = () => {
  queue.length = 0;
  busy = false;
  if (gapTimer !== undefined) window.clearTimeout(gapTimer);
  gapTimer = undefined;
  if (current) {
    current.onended = current.onerror = null;
    current.pause();
    current = null;
  }
};

export function say(text: string, who: Speaker) {
  if (typeof window === "undefined" || !text) return;
  const { volume, muted } = soundStore.get();
  if (muted || volume === 0) return;
  if (!hooked) {
    hooked = true;
    // Muting should silence a line that is already being spoken.
    soundStore.subscribe(() => {
      const s = soundStore.get();
      if (s.muted || s.volume === 0) clearAll();
    });
  }
  // Lines queue up, so a conversation is heard one voice at a time.
  queue.push({ text, who });
  speakNext();
}

export function stopSpeaking() {
  if (typeof window !== "undefined") clearAll();
}

export function holdSpeech(hold: boolean) {
  if (typeof window === "undefined") return;
  held = hold;
  if (hold) current?.pause();
  else {
    void current?.play().catch(finish);
    speakNext(); // continues if we were paused in the gap between lines
  }
}
