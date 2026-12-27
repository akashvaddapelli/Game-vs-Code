"use client";

import gsap from "gsap";
import { useEffect, useLayoutEffect, useRef } from "react";
import { ITEMS, type SceneData, type Step } from "./levels";
import Person, { type Face, type Look } from "./Person";
import { play } from "./sound";
import { holdSpeech, say, stopSpeaking, type Speaker } from "./speech";
import type { SoundName } from "./synth";

export type Mood = "looking" | "waiting" | "annoyed" | "happy" | "relieved" | "leaving";

export type SceneState = { data: SceneData; mood: Mood; served: boolean; stars: number; paused: boolean };

export const starText = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);
const VERDICTS: Record<number, string> = { 5: "Five stars! Amazing service!", 4: "Great service, thank you!", 3: "Good pizza, slow service." };

const FOOD = ["🍕", "🍔", "🍝"];

const GIRL: Look = { skin: "#f2c09a", hair: "#4a2c1d", top: "#e11d48", bottom: "#e11d48", style: "girl" };
const WAITER: Look = { skin: "#c98d62", hair: "#171412", top: "#1f2937", bottom: "#111827", style: "waiter" };
const MANAGER: Look = { skin: "#e8b38c", hair: "#6b7280", top: "#1e3a8a", bottom: "#172554", style: "manager" };

const CHEF: Look = { skin: "#d9a074", hair: "#3f2a1d", top: "#f8fafc", bottom: "#334155", style: "chef" };

// Stage positions, in drawing units.
const DOOR_X = 125;
const SEAT_X = 440;
const FLOOR_Y = 530;
const SEAT_Y = 556;
const BESIDE = 590; // waiter at her table
const PASS = 800; // waiter at the kitchen counter
const KITCHEN_PAN = -600; // how far the camera moves to show the kitchen

const KITCHEN_STEPS: Step[] = ["slip", "check", "hand", "response"];
// (the rating happens back at her table)
const GUEST_FACE: Record<Mood, string> = {
  looking: "🙂 patient", waiting: "😟 waiting", annoyed: "😠 annoyed", happy: "😍 delighted", relieved: "😌 relieved", leaving: "😡 leaving",
};

const FACES: Record<Mood, Face> = {
  looking: "calm",
  waiting: "worried",
  annoyed: "angry",
  happy: "happy",
  relieved: "happy",
  leaving: "angry",
};

function speech({ mood, served, data, stars }: SceneState): string {
  if (mood === "leaving") return "That's it, I'm leaving!";
  if (mood === "annoyed") return "Hurry up, please!";
  if (data.step === "menu") {
    if (served) return mood === "happy" ? "Yum! I know what I want!" : "Finally, the menu!";
    if (mood === "waiting") return "Still waiting…";
    return data.lines.some(Boolean) ? "Oh, something's there!" : "My menu is empty…";
  }
  if (data.step === "order") return served ? "" : "I'd like a pizza, please!";
  if (data.step === "response" && served) return mood === "happy" ? "Delicious! Thank you!" : "At last! Thank you.";
  if (data.step === "rating") return served ? VERDICTS[stars] : "That was tasty! Let me rate you.";
  return mood === "waiting" ? "Is my pizza coming?" : "";
}

/** A speech bubble. `delay` lets a conversation appear one line at a time. */
function Bubble({ x, y, lines, delay = 0 }: { x: number; y: number; lines: string[]; delay?: number }) {
  const width = Math.max(...lines.map((l) => l.length)) * 9.6 + 34;
  const height = lines.length * 22 + 20;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="say" style={{ animationDelay: `${delay}s` }}>
        <rect x={-width / 2} y={-height} width={width} height={height} rx="20" fill="#fff" />
        <path d="M-8 -1 L8 -1 L0 13 Z" fill="#fff" />
        {lines.map((line, i) => (
          <text key={line} y={-height + 26 + i * 22} textAnchor="middle" fontSize="18" fontWeight="700" fill="#1f2430">{line}</text>
        ))}
      </g>
    </g>
  );
}

type Props = { intro: boolean; state: SceneState; onIntroDone: () => void };

export default function RestaurantScene({ intro, state, onIntroDone }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const done = useRef(onIntroDone);
  useEffect(() => {
    done.current = onIntroDone;
  });

  const { data, mood, served, stars, paused } = state;

  // While the player is thinking, every character holds still.
  useLayoutEffect(() => {
    if (!paused) return;
    gsap.globalTimeline.pause();
    return () => void gsap.globalTimeline.resume();
  }, [paused]);
  const step = data.step;
  const guestStep = step === "menu" || step === "order" || step === "response" || step === "rating";
  // She starts eating once the pizza arrives, and carries on into the rating step.
  const eating = (step === "response" && served) || step === "rating";
  const kitchen = KITCHEN_STEPS.includes(step);
  const leaving = mood === "leaving";

  // Entrance: the girl walks in, sits down and picks up the menu.
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.set(".waiter", { x: PASS, y: FLOOR_Y });
      gsap.set(".chef", { x: 1040, y: FLOOR_Y });
      // The manager stays hidden until he is needed.
      gsap.set(".manager", { x: 800, y: FLOOR_Y, autoAlpha: 0 });
      gsap.set(".girl", { x: SEAT_X, y: SEAT_Y });
      if (!intro) return;

      gsap.set(".girl", { x: DOOR_X, y: FLOOR_Y, opacity: 0, scale: 0.9, svgOrigin: "0 0" });
      gsap.set(".held-menu", { y: 40, opacity: 0 });
      gsap.set(".caption", { opacity: 0 });
      const tl = gsap.timeline({ onComplete: () => done.current() });
      tl.to(".door", { scaleX: 0.12, duration: 0.8, ease: "power2.inOut" }, 0.5)
        .to(".girl", { opacity: 1, scale: 1, duration: 0.5 }, 1.1)
        .to(".girl", { x: SEAT_X, duration: 2.8, ease: "sine.inOut" }, 1.6)
        .fromTo(".girl .leg", { rotation: -16 }, { rotation: 16, svgOrigin: "0 -96", duration: 0.28, repeat: 9, yoyo: true, stagger: { each: 0.28, from: "start" } }, 1.6)
        .fromTo(".girl .body", { y: 0 }, { y: -7, duration: 0.14, repeat: 19, yoyo: true }, 1.6)
        .to(".door", { scaleX: 1, duration: 0.7, ease: "power2.inOut" }, 2.4)
        .set(".girl .leg", { rotation: 0 }, 4.45)
        .to(".girl", { y: SEAT_Y, duration: 0.5, ease: "back.out(1.6)" }, 4.5)
        .to(".held-menu", { y: 0, opacity: 1, duration: 0.6, ease: "power2.out" }, 5.2)
        .to(".camera", { scale: 1.07, svgOrigin: "440 420", duration: 1.4, ease: "sine.inOut" }, 4.6)
        .to(".caption", { opacity: 1, duration: 0.4 }, 5.7)
        .to({}, { duration: 0.8 })
        .to(".camera", { scale: 1, duration: 0.5 });
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const cue = (name: SoundName, at: number) => tl.call(() => { if (!still) play(name); }, undefined, at);
      cue("doorOpen", 0.5);
      for (let i = 0; i < 10; i++) cue("step", 1.65 + i * 0.28);
      cue("doorClose", 3.05);
      cue("chair", 4.45);
      cue("page", 5.2);
      cue("chime", 5.7);
      if (still) tl.progress(1);
    }, root);
    return () => ctx.revert();
  }, [intro]);

  // Her voice follows her mood.
  const lastMood = useRef(mood);
  useEffect(() => {
    if (lastMood.current === mood) return;
    lastMood.current = mood;
    if (mood === "waiting") play("hmm");
    if (mood === "annoyed") play("annoyed");
    if ((mood === "happy" || mood === "relieved") && guestStep) play(mood, step === "response" ? 2.2 : 0.45);
  }, [mood, step, guestStep]);

  // Idle life: she breathes, and looks around while she waits.
  useLayoutEffect(() => {
    if (intro || leaving || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.to(".girl .body", { y: -3, duration: 1.3, repeat: -1, yoyo: true, ease: "sine.inOut" });
      if (served) {
        gsap.to(".girl .head", { rotation: 6, svgOrigin: "0 -180", duration: 0.5, repeat: -1, yoyo: true });
        return;
      }
      const speed = mood === "annoyed" ? 0.25 : mood === "waiting" ? 0.45 : 0.8;
      gsap
        .timeline({ repeat: -1, repeatDelay: speed })
        .to(".girl .head", { x: -9, rotation: -6, svgOrigin: "0 -180", duration: speed })
        .to(".girl .head", { x: 9, rotation: 6, duration: speed }, `+=${speed}`)
        .to(".girl .head", { x: 0, rotation: 0, duration: speed }, `+=${speed}`);
    }, root);
    return () => ctx.revert();
  }, [intro, leaving, served, mood]);

  // Too slow: she walks out and the manager comes to have a word.
  useLayoutEffect(() => {
    if (!leaving) return;
    const ctx = gsap.context(() => {
      gsap.set(".scold", { opacity: 0 });
      const tl = gsap.timeline();
      tl.to(".held-menu", { y: 40, opacity: 0, duration: 0.3 })
        .to(".girl", { y: FLOOR_Y, duration: 0.3 })
        .to(".door", { scaleX: 0.12, duration: 0.5 }, 0.6)
        .to(".girl", { x: DOOR_X, duration: 1.8, ease: "none" }, 0.7)
        .fromTo(".girl .leg", { rotation: -18 }, { rotation: 18, svgOrigin: "0 -96", duration: 0.2, repeat: 8, yoyo: true, stagger: 0.2 }, 0.7)
        .to(".girl", { opacity: 0, duration: 0.3 })
        .to(".door", { scaleX: 1, duration: 0.25, ease: "power4.in" })
        .to(".manager", { x: 540, autoAlpha: 1, duration: 1, ease: "power2.out" }, "-=0.4")
        .to(".scold", { opacity: 1, duration: 0.25 })
        .fromTo(".manager .arm.left", { rotation: 40 }, { rotation: 75, svgOrigin: "-27 -162", duration: 0.25, repeat: 7, yoyo: true }, "<");
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      // Positions follow the movement above; labels are seconds into the timeline.
      const cue = (name: SoundName, at: number) => tl.call(() => { if (!still) play(name); }, undefined, at);
      cue("angry", 0.05);
      cue("chair", 0.3);
      cue("doorOpen", 0.6);
      for (let i = 0; i < 8; i++) cue("stomp", 0.75 + i * 0.22);
      cue("doorSlam", 2.8);
      cue("step", 2.7);
      cue("step", 3);
      cue("step", 3.25);
      cue("scold", 3.6);
      if (still) {
        tl.progress(1);
        play("angry");
        play("scold", 0.8);
      }
    }, root);
    return () => ctx.revert();
  }, [leaving]);

  // Where the waiter stands and where the camera looks, for each step of the story.
  let waiterX = PASS;
  let waiterDelay = 0;
  let pan = kitchen ? KITCHEN_PAN : 0;
  if (step === "order") {
    waiterX = served ? PASS : BESIDE;
    if (served) {
      waiterDelay = 3.6; // long enough to read his thank-you
      pan = KITCHEN_PAN;
    }
  }
  if (step === "rating" || (step === "response" && served)) {
    waiterX = BESIDE;
    pan = 0;
  }
  if (leaving) pan = 0;
  if (intro) waiterX = PASS;

  const lastWaiterX = useRef(PASS);
  useLayoutEffect(() => {
    if (intro) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const moved = lastWaiterX.current !== waiterX;
    lastWaiterX.current = waiterX;
    const ctx = gsap.context(() => {
      gsap.to(".pan", { x: pan, duration: still ? 0 : 1.4, delay: still ? 0 : waiterDelay, ease: "power2.inOut" });
      gsap.to(".waiter", { x: waiterX, duration: still ? 0 : 1.5, delay: still ? 0 : waiterDelay, ease: "sine.inOut" });
      if (moved && !still) {
        gsap.fromTo(".waiter .leg", { rotation: -14 }, { rotation: 14, svgOrigin: "0 -96", duration: 0.19, delay: waiterDelay, repeat: 7, yoyo: true, stagger: 0.19, onComplete: () => void gsap.set(".waiter .leg", { rotation: 0 }) });
      }
      if (moved) gsap.delayedCall(waiterDelay, () => play("waiter"));
    }, root);
    // Stop the movement but keep positions, so the next step carries on from here.
    return () => ctx.kill();
  }, [intro, pan, waiterX, waiterDelay]);

  useEffect(() => {
    if (!served) return;
    const ctx = gsap.context(() => {
      const at = (seconds: number, name: SoundName) => gsap.delayedCall(seconds, () => play(name));
      if (step === "order") at(0.4, "chime");
      if (step === "slip") { at(0.2, "page"); at(1.4, "hmm"); }
      if (step === "check") { at(0.2, "doorClose"); at(1.8, "serve"); }
      if (step === "hand") at(0.2, "page");
      if (step === "response") at(1.6, "serve");
    });
    return () => ctx.kill();
  }, [served, step]);

  useLayoutEffect(() => {
    if (!eating || leaving) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = gsap.context(() => {
      if (still) {
        gsap.set(".meal, .bite", { autoAlpha: 0 });
        return;
      }
      gsap.set(".bite", { autoAlpha: 0 });
      const tl = gsap.timeline({ delay: 2.3 });
      for (let i = 0; i < 4; i++) {
        tl.set(".bite", { x: 34, y: -118, autoAlpha: 1 })
          .to(".girl .arm.right", { rotation: 150, svgOrigin: "27 -162", duration: 0.45, ease: "power1.inOut" })
          .to(".bite", { x: 6, y: -186, duration: 0.45, ease: "power1.inOut" }, "<")
          .call(() => play("chew"))
          .set(".bite", { autoAlpha: 0 })
          .to(".meal", { scale: 0.75 - i * 0.25, svgOrigin: "440 425", duration: 0.2 }, "<")
          .to(".girl .arm.right", { rotation: 0, svgOrigin: "27 -162", duration: 0.4 }, "+=0.15");
      }
    }, root);
    return () => ctx.revert();
  }, [eating, leaving]);

  // Her stars appear one at a time once the rating is saved.
  useEffect(() => {
    if (step !== "rating" || !served) return;
    const ctx = gsap.context(() => {
      for (let i = 0; i < stars; i++) gsap.delayedCall(0.5 + i * 0.3, () => play("star"));
    });
    return () => ctx.kill();
  }, [step, served, stars]);

  const orderTaken = step === "order" && served;
  const chefHasSlip = (step === "slip" && (served || (data.step === "slip" && !!data.order))) || step === "check";
  const onTray = (data.step === "hand" && (served || !!data.tray)) || (step === "response" && !served);
  const waiterCarries = onTray ? "🍕" : orderTaken || (step === "slip" && !chefHasSlip) ? "📝" : "";
  const counterPizza = (step === "check" && served) || (data.step === "hand" && !onTray && !!data.chefPizza);
  const baking = data.step === "check" && (served || data.decision === "Make it");
  const her = paused ? "" : speech(state);

  // The same lines the bubbles show, said aloud when they appear. Delays match the bubbles'.
  // (A quarter second extra lets the level put the scene on hold first, so nothing is said early.)
  const lines: { who: Speaker; text: string; delay: number }[] = [];
  if (!intro && !leaving) {
    if (her) lines.push({ who: "girl", text: her, delay: step === "response" && served ? 1.8 : 0 });
    if (orderTaken) lines.push({ who: "waiter", text: "Thank you for the order, ma'am. I'll bring your order!", delay: 0.4 });
    if (step === "slip" && served) {
      lines.push({ who: "waiter", text: "Chef, give me a pizza!", delay: 0 });
      lines.push({ who: "chef", text: "One pizza, coming up!", delay: 1.3 });
    }
    if (step === "check" && served) lines.push({ who: "chef", text: "None ready. Baking a fresh one!", delay: 0 });
    if (step === "hand" && served) lines.push({ who: "chef", text: "Here you go!", delay: 0 });
  }
  if (!intro && leaving) {
    // The manager speaks once he has walked over (see the leaving timeline).
    lines.push({ who: "manager", text: "You kept our guest waiting! Be quicker next time.", delay: 3.6 });
  }
  const spoken = JSON.stringify(lines);
  useEffect(() => {
    const timers = (JSON.parse(spoken) as typeof lines).map((l) => window.setTimeout(() => say(l.text, l.who), l.delay * 1000 + 250));
    return () => {
      timers.forEach(clearTimeout);
      stopSpeaking();
    };
  }, [spoken]);
  // Voices stop while the game is on hold, and carry on afterwards.
  useEffect(() => {
    holdSpeech(paused);
    return () => holdSpeech(false);
  }, [paused]);

  return (
    <div className={paused ? "restaurant paused" : "restaurant"} ref={root}>
      {!intro && (
        <div className="order-card">
          {data.step === "menu" && (
            <>
              <div className="card-title">Her menu</div>
              {ITEMS.map((item, i) => (
                <div key={item} className="menu-row">
                  <span aria-hidden>{FOOD[i]}</span>
                  <span key={data.lines[i]} className={data.lines[i] ? "pop" : "blank"}>
                    {data.lines[i] || "……"}
                  </span>
                </div>
              ))}
            </>
          )}
          {data.step === "order" && (
            <>
              <div className="card-title">Request</div>
              <div key={`m:${data.method}`} className="pop">method: {data.method || "…"}</div>
              <div key={`i:${data.item}`} className="pop">item: {data.item || "…"}</div>
            </>
          )}
          {data.step === "slip" && (
            <>
              <div className="card-title">Order slip</div>
              <div>slip.item: Pizza</div>
              <div key={`o:${data.order}`} className="pop">chef.order: {data.order || "…"}</div>
            </>
          )}
          {data.step === "check" && (
            <>
              <div className="card-title">Kitchen check</div>
              <div>Pizzas ready: {served ? 1 : 0}</div>
              <div key={`d:${data.decision}`} className="pop">Chef decides: {data.decision || "…"}</div>
            </>
          )}
          {data.step === "hand" && (
            <>
              <div className="card-title">Handover</div>
              <div key={`c:${data.chefPizza}`} className="pop">chef.pizza: {data.chefPizza || "(empty)"}</div>
              <div key={`t:${data.tray}`} className="pop">waiter.tray: {data.tray || "(empty)"}</div>
            </>
          )}
          {data.step === "response" && (
            <>
              <div className="card-title">Response</div>
              <div key={`s:${data.status}`} className="pop">status: {data.status || "…"}</div>
              <div key={`b:${data.body}`} className="pop">body: {data.body || "…"}</div>
            </>
          )}
          {data.step === "rating" && (
            <>
              <div className="card-title">Rating</div>
              <div>She gives: <span className="stars">{starText(stars)}</span></div>
              <div key={`r:${data.saved}`} className="pop">review.stars: {data.saved ? stars : "…"}</div>
            </>
          )}
          {kitchen && step !== "rating" && <div className="guest">Guest: {GUEST_FACE[mood]}</div>}
        </div>
      )}

      <svg viewBox="30 130 640 460" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Your restaurant and its kitchen">
        <g className="pan"><g className="camera">
          {/* room: oversized so it fills any screen shape */}
          <rect x="-2000" y="-2000" width="4800" height="2500" fill="#fde9c4" />
          <rect x="-2000" y="390" width="4800" height="110" fill="#c2763f" />
          <rect x="-2000" y="500" width="4800" height="2000" fill="#8a5a3b" />
          <path d="M-2000 500 H2800 M-2000 545 H2800" stroke="#784c30" strokeWidth="3" />

          {/* kitchen */}
          <rect x="700" y="-2000" width="2100" height="2500" fill="#e2e8f0" />
          <path d="M700 250 H2800 M700 310 H2800 M700 370 H2800 M780 190 V430 M880 190 V430 M980 190 V430 M1080 190 V430 M1180 190 V430" stroke="#cbd5e1" strokeWidth="3" />
          <rect x="700" y="500" width="2100" height="2000" fill="#64748b" />
          <rect x="692" y="-2000" width="16" height="2500" fill="#78350f" />
          <rect x="1110" y="330" width="130" height="180" rx="10" fill="#475569" />
          <rect className={baking ? "oven on" : "oven"} x="1126" y="365" width="98" height="70" rx="8" fill="#1e293b" />
          <text x="1175" y="320" textAnchor="middle" fontSize="20" fontWeight="800" fill="#475569">OVEN</text>

          {/* window */}
          <rect x="255" y="205" width="150" height="110" rx="8" fill="#bae6fd" stroke="#92400e" strokeWidth="9" />
          <path d="M330 205 V315 M255 260 H405" stroke="#92400e" strokeWidth="5" />
          {/* lamp */}
          <path d="M440 -200 V180" stroke="#57534e" strokeWidth="3" />
          <path d="M410 205 Q440 160 470 205 Z" fill="#f59e0b" />
          <circle cx="440" cy="212" r="9" fill="#fef08a" />

          {/* entry door: frame, outside, and the panel that swings */}
          <rect x="62" y="232" width="126" height="270" fill="#78350f" />
          <rect x="72" y="242" width="106" height="260" fill="#7dd3fc" />
          <g className="door" style={{ transformOrigin: "72px 370px" }}>
            <rect x="72" y="242" width="106" height="260" fill="#a16207" />
            <rect x="90" y="262" width="70" height="80" rx="6" fill="#bae6fd" />
            <circle cx="162" cy="385" r="6" fill="#fde047" />
          </g>

          <g className="chef">
            <Person look={CHEF} face={served ? "happy" : "calm"} />
            {chefHasSlip && <text x="-52" y="-112" fontSize="40" textAnchor="middle">📝</text>}
          </g>
          <rect x="850" y="430" width="140" height="80" rx="8" fill="#94a3b8" />
          <rect x="842" y="420" width="156" height="16" rx="6" fill="#475569" />
          {counterPizza && <text x="920" y="420" fontSize="48" textAnchor="middle" className="say" style={{ animationDelay: step === "check" ? "1.8s" : "0s" }}>🍕</text>}

          <g className="waiter">
            <Person look={WAITER} face={served ? "happy" : "calm"} />
            {waiterCarries && <text x="-52" y="-112" fontSize="44" textAnchor="middle">{waiterCarries}</text>}
          </g>

          {/* chair, guest, then the table in front of her legs */}
          <rect x="398" y="370" width="84" height="140" rx="14" fill="#7c2d12" />
          <g className="girl">
            <Person look={GIRL} face={FACES[mood]} />
            {eating && !leaving && <text className="bite" fontSize="26" textAnchor="middle" opacity="0">🍕</text>}
          </g>
          <path d="M350 425 H530 L548 540 H332 Z" fill="#f8fafc" />
          <path d="M350 425 H530 L533 445 H347 Z" fill="#dc2626" />
          {eating && !leaving && (
            <g className="meal">
              <text x="440" y="437" fontSize="48" textAnchor="middle" className="say" style={{ animationDelay: "1.6s" }}>🍕</text>
            </g>
          )}
          {step === "rating" && served && (
            <g fontSize="40" textAnchor="middle" fill="#f59e0b">
              {Array.from({ length: 5 }, (_, i) => (
                <text key={i} x={360 + i * 40} y="162" className="say" style={{ animationDelay: `${0.5 + i * 0.3}s` }}>{i < stars ? "★" : "☆"}</text>
              ))}
            </g>
          )}

          {!leaving && (step === "menu" || step === "order") && (
            <g className="held-menu">
              <g transform="translate(440 424)">
                <rect x="-40" y="-52" width="80" height="58" rx="5" fill="#7f1d1d" />
                <rect x="-35" y="-47" width="70" height="48" rx="3" fill="#fffbeb" />
                <text y="-34" textAnchor="middle" fontSize="12" fontWeight="800" fill="#7f1d1d">MENU</text>
                {ITEMS.map((item, i) => {
                  const shown = data.step !== "menu" || data.lines[i].includes(item);
                  return (
                    <text key={item} x={(i - 1) * 21} y="-12" textAnchor="middle" fontSize="18" opacity={shown ? 1 : 0.15}>
                      {FOOD[i]}
                    </text>
                  );
                })}
                <circle cx="-40" cy="-22" r="8" fill={GIRL.skin} />
                <circle cx="40" cy="-22" r="8" fill={GIRL.skin} />
              </g>
            </g>
          )}

          {/* what people are saying, one line after another */}
          {!intro && !leaving && her && <Bubble key={her} x={440} y={270} lines={[her]} delay={step === "response" && served ? 1.8 : 0} />}
          {orderTaken && !leaving && <Bubble x={530} y={225} lines={["Thank you for the order, ma'am.", "I'll bring your order!"]} delay={0.4} />}
          {step === "slip" && served && !leaving && (
            <>
              <Bubble x={810} y={240} lines={["Chef, give me a pizza!"]} />
              <Bubble x={1030} y={190} lines={["One pizza, coming up!"]} delay={1.3} />
            </>
          )}
          {step === "check" && served && !leaving && <Bubble x={1010} y={220} lines={["None ready.", "Baking a fresh one!"]} />}
          {step === "hand" && served && !leaving && <Bubble x={1030} y={220} lines={["Here you go!"]} />}

          <g className="manager">
            <Person look={MANAGER} face="angry" />
            <g className="scold" opacity="0">
              <rect x="-190" y="-340" width="300" height="72" rx="18" fill="#fff" stroke="#b91c1c" strokeWidth="3" />
              <text x="-40" y="-310" textAnchor="middle" fontSize="20" fontWeight="800" fill="#b91c1c">You kept our guest waiting!</text>
              <text x="-40" y="-283" textAnchor="middle" fontSize="18" fill="#1f2430">Be quicker next time.</text>
            </g>
          </g>

          {intro && (
            <g className="caption">
              <rect x="300" y="170" width="280" height="42" rx="21" fill="#1f2430" />
              <text x="440" y="197" textAnchor="middle" fontSize="19" fontWeight="700" fill="#fff">Your first guest is here!</text>
            </g>
          )}
        </g></g>
      </svg>
    </div>
  );
}
