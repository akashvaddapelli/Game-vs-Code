"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { Lang } from "./game/interpreter";
import { LANGUAGES, LEVELS, type Result } from "./game/levels";
import RestaurantScene from "./game/RestaurantScene";

// The editor is loaded on its own so the first screen appears quickly.
const CodeEditor = dynamic(() => import("./game/CodeEditor"), {
  ssr: false,
  loading: () => <div className="editor loading">Loading editor…</div>,
});

export default function Home() {
  const [lang, setLang] = useState<Lang | null>(null);
  const [run, setRun] = useState(0); // bumps on restart to reload the editor

  if (!lang) {
    return (
      <main className="screen">
        <div className="hero" aria-hidden>🍕👨‍🍳🤵</div>
        <h1>Code Kitchen</h1>
        <p>Run a restaurant with code. The menu is the frontend, the waiter is the API, the kitchen is the backend.</p>
        <h2>Pick your language</h2>
        <div className="choices">
          {LANGUAGES.map((l) => (
            <button key={l.id} className="btn btn-orange" onClick={() => setLang(l.id)}>
              {l.label}
            </button>
          ))}
        </div>
        <p className="note">Your code runs in a built-in practice runner that covers the basics of each language.</p>
      </main>
    );
  }

  return (
    <Game
      key={`${lang}-${run}`}
      lang={lang}
      onRestart={() => setRun((n) => n + 1)}
      onChangeLanguage={() => setLang(null)}
    />
  );
}

type GameProps = { lang: Lang; onRestart: () => void; onChangeLanguage: () => void };

function Game({ lang, onRestart, onChangeLanguage }: GameProps) {
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [used, setUsed] = useState(0); // seconds spent on finished levels
  const level = LEVELS[index];

  if (done) {
    return (
      <main className="screen">
        <div className="hero" aria-hidden>🏆</div>
        <h1>Restaurant open!</h1>
        <p>
          You built the menu, the waiter and the kitchen in {LANGUAGES.find((l) => l.id === lang)!.label} in {used} seconds.
        </p>
        <div className="choices">
          <button className="btn btn-orange" onClick={onRestart}>Play again</button>
          <button className="btn" onClick={onChangeLanguage}>Another language</button>
        </div>
      </main>
    );
  }

  return (
    <Round
      key={index}
      lang={lang}
      index={index}
      onRestart={onRestart}
      onChangeLanguage={onChangeLanguage}
      onNext={(seconds) => {
        setUsed((n) => n + seconds);
        if (index === LEVELS.length - 1) setDone(true);
        else setIndex(index + 1);
      }}
      seconds={level.seconds}
    />
  );
}

type RoundProps = GameProps & {
  index: number;
  seconds: number;
  onNext: (secondsUsed: number) => void;
};

/** One level. It is remounted for every level, so all its state starts fresh. */
function Round({ lang, index, seconds, onNext, onRestart, onChangeLanguage }: RoundProps) {
  const level = LEVELS[index];
  const starter = level.starter[lang];
  const [code, setCode] = useState(starter);
  const [preview, setPreview] = useState(starter); // code the scene is showing
  const [timeLeft, setTimeLeft] = useState(seconds);
  const [submitted, setSubmitted] = useState<Result | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);

  const won = submitted?.status === "success";
  const failed = !won && timeLeft <= 0;

  // The scene follows the editor, a moment after the player pauses.
  useEffect(() => {
    const t = setTimeout(() => setPreview(code), 120);
    return () => clearTimeout(t);
  }, [code]);

  const live = useMemo(() => level.check(preview, lang), [level, preview, lang]);

  // On phones the on-screen keyboard covers the page without resizing it,
  // so size the game to the area that is still visible.
  const [height, setHeight] = useState<number>();
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const fit = () => {
      if (view.scale > 1.01) return; // leave pinch-zoom alone
      setHeight(view.height);
      window.scrollTo(0, 0);
    };
    view.addEventListener("resize", fit);
    return () => view.removeEventListener("resize", fit);
  }, []);

  useEffect(() => {
    if (won || failed) return;
    const t = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [won, failed]);

  const submit = () => {
    if (won || failed) return;
    setPreview(code);
    setSubmitted(level.check(code, lang));
  };

  const last = index === LEVELS.length - 1;
  const feedback = failed ? { status: "error" as const, message: "Time's up! ⏳" } : submitted;

  return (
    <main className="game" style={{ height }}>
      <section className="top">
        <header className="bar">
          <button className="chip" onClick={onChangeLanguage} title="Change language">
            ← {LANGUAGES.find((l) => l.id === lang)!.label}
          </button>
          <strong>
            {index + 1}/{LEVELS.length} · {level.title} <span className="place">({level.place})</span>
          </strong>
          <span className={timeLeft <= 10 && !won ? "timer low" : "timer"}>⏳ {timeLeft}s</span>
        </header>
        <RestaurantScene data={live.scene} status={live.status} served={won} failed={failed} />
      </section>

      <section className="bottom">
        <p className="task">{level.task}</p>
        <CodeEditor
          initialCode={starter}
          lang={lang}
          onChange={(value) => {
            setCode(value);
            if (!won) setSubmitted(null);
          }}
          onSubmit={submit}
        />

        {showAnswer && <pre className="answer">{level.answer[lang]}</pre>}

        <div className={`feedback ${feedback?.status ?? ""}`} role="status" aria-live="polite">
          {feedback?.message ??
            (live.status === "success" ? "Looks good. Press Serve!" : "The restaurant updates as you type.")}
        </div>

        <footer className="actions">
          {won ? (
            <button className="btn btn-green" onClick={() => onNext(seconds - timeLeft)}>
              {last ? "Finish" : "Next level"} →
            </button>
          ) : (
            <button className="btn btn-green" onClick={submit} disabled={failed}>Serve ▶</button>
          )}
          <button className="btn" onClick={onRestart}>Reset</button>
          <button className="btn btn-orange" onClick={() => setShowAnswer((v) => !v)}>
            {showAnswer ? "Hide" : "Ans"}
          </button>
        </footer>
      </section>
    </main>
  );
}
