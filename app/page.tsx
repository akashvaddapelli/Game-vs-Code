"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Lang } from "./game/interpreter";
import { play, setAmbience, unlockSound } from "./game/sound";
import VolumeControl from "./game/VolumeControl";
import { BADGES } from "./game/badges";
import LanguageMenu from "./game/LanguageMenu";
import { LANGUAGES, LEVELS, type Result, type Step } from "./game/levels";
import type { Mood, SceneState } from "./game/RestaurantScene";

// The animation code is only downloaded after the player presses start.
const loadScene = () => import("./game/RestaurantScene");
const RestaurantScene = dynamic(loadScene, {
  ssr: false,
  loading: () => <div className="restaurant loading">Opening the restaurant…</div>,
});

const LearnDialog = dynamic(() => import("./game/LearnDialog"), { ssr: false });
const AnswerDialog = dynamic(() => import("./game/AnswerDialog"), { ssr: false });

// How long each success scene plays before the next snippet appears.
const CELEBRATE: Record<Step, number> = {
  menu: 3000, order: 5800, slip: 3800, check: 3800, hand: 2800, response: 9000, rating: 4500,
};

// The editor is loaded on its own so the first screen appears quickly.
const CodeEditor = dynamic(() => import("./game/CodeEditor"), {
  ssr: false,
  loading: () => <div className="editor loading">Loading editor…</div>,
});

export default function Home() {
  const [started, setStarted] = useState(false);
  const [lang, setLang] = useState<Lang | null>(null);
  const [introDone, setIntroDone] = useState(false);
  const [run, setRun] = useState(0); // bumps on restart to reload the editor

  if (!started) {
    return (
      <main className="screen">
        <div className="hero" aria-hidden>🍕👨‍🍳🤵</div>
        <h1>Code Kitchen</h1>
        <p>Run a restaurant with code. The menu is the frontend, the waiter is the API, the kitchen is the backend.</p>
        <button className="btn btn-orange" onClick={() => {
          unlockSound(); // has to happen inside the tap
          setAmbience(true);
          setStarted(true);
          void loadScene();
        }}>
          Let&apos;s start gaming
        </button>
      </main>
    );
  }

  // The timer starts only once the intro is over.
  if (!lang) {
    return (
      <main className="screen picker">
        <h1>What language do you want to play with?</h1>
        <div className="langs">
          {LANGUAGES.map((l, i) => (
            <button key={l.id} className="lang" style={{ animationDelay: `${i * 70}ms` }} onClick={() => { play("tap"); setLang(l.id); }}>
              <span className="badge" style={{ background: BADGES[l.id].color }} aria-hidden>{BADGES[l.id].tag}</span>
              <span className="lang-name">{l.label}</span>
              <span className="lang-about">{BADGES[l.id].about}</span>
            </button>
          ))}
        </div>
        <p className="note">You can switch at any time during the game.</p>
        <VolumeControl />
      </main>
    );
  }

  return (
    <Game
      key={run}
      lang={lang}
      intro={!introDone}
      onIntroDone={() => setIntroDone(true)}
      onLanguage={setLang}
      onRestart={() => setRun((n) => n + 1)}
    />
  );
}

type GameProps = { lang: Lang; onRestart: () => void; onLanguage: (lang: Lang) => void };

type StageProps = GameProps & { intro: boolean; onIntroDone: () => void };

function Game({ lang, intro, onIntroDone, onRestart, onLanguage }: StageProps) {
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [used, setUsed] = useState(0); // seconds spent on finished levels
  const [roundLang, setRoundLang] = useState(lang); // language of the level on screen
  const [solved, setSolved] = useState(false);
  const [attempt, setAttempt] = useState(0); // bumps to retry only the current snippet
  if (!solved && roundLang !== lang) setRoundLang(lang);
  const [scene, setScene] = useState<SceneState>({ data: LEVELS[0].empty, mood: "looking", served: false, stars: 5, paused: false });
  const [height, setHeight] = useVisibleHeight();

  // The room is busy until the game is complete.
  useEffect(() => {
    setAmbience(!done);
    if (done) play("fanfare");
  }, [done]);

  // Fetch the editor while the intro plays, so it is ready when it slides in.
  useEffect(() => {
    void import("./game/CodeEditor");
    return () => setHeight(undefined);
  }, [setHeight]);
  const level = LEVELS[index];

  // Her rating reflects how much of the allowed time the player needed.
  const allowed = LEVELS.slice(0, -1).reduce((sum, l) => sum + l.seconds, 0);
  const stars = used <= allowed * 0.35 ? 5 : used <= allowed * 0.6 ? 4 : 3;

  if (done) {
    return (
      <main className="screen">
        <div className="hero" aria-hidden>🏆</div>
        <h1>Restaurant open!</h1>
        <p className="final-stars" aria-label={`${stars} out of 5 stars`}>{"★".repeat(stars) + "☆".repeat(5 - stars)}</p>
        <p>
          You took her order all the way to a rating in {used} seconds.
        </p>
        <div className="choices">
          <button className="btn btn-orange" onClick={() => { play("tap"); onRestart(); }}>Play again</button>
        </div>
        <VolumeControl />
      </main>
    );
  }

  return (
    <main className={intro ? "game" : "game playing"} style={{ height }}>
      <section className="stage">
        <RestaurantScene intro={intro} state={scene} onIntroDone={onIntroDone} />
        {intro && <button className="btn skip" onClick={onIntroDone}>Skip intro ⏭</button>}
        <VolumeControl />
      </section>
      {!intro && (
        <Round
          key={`${roundLang}-${index}-${attempt}`} // a new language restarts an unsolved level
          lang={roundLang}
          selected={lang}
          onSolved={() => setSolved(true)}
          onScene={setScene}
          stars={stars}
          index={index}
          onRestart={onRestart}
          onRetry={() => setAttempt((n) => n + 1)}
          onLanguage={onLanguage}
          onNext={(seconds) => {
            setUsed((n) => n + seconds);
            setSolved(false);
            if (index === LEVELS.length - 1) setDone(true);
            else setIndex(index + 1);
          }}
          seconds={level.seconds}
        />
      )}
    </main>
  );
}

type RoundProps = GameProps & {
  selected: Lang; // chosen in the dropdown; can differ from lang once solved
  onSolved: () => void;
  onScene: (scene: SceneState) => void;
  stars: number;
  index: number;
  seconds: number;
  onNext: (secondsUsed: number) => void;
  onRetry: () => void;
};

/** One level. It is remounted for every level, so all its state starts fresh. */
function Round({ lang, selected, onSolved, onScene, stars, index, seconds, onNext, onRestart, onRetry, onLanguage }: RoundProps) {
  const level = LEVELS[index];
  const starter = level.starter[lang];
  const [code, setCode] = useState(starter);
  const [preview, setPreview] = useState(starter); // code the scene is showing
  const [timeLeft, setTimeLeft] = useState(seconds);
  const [submitted, setSubmitted] = useState<Result | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);

  const [ready, setReady] = useState(false); // each snippet starts on hold
  const [learning, setLearning] = useState(false);
  const [explaining, setExplaining] = useState(false); // "Learn this answer" is open
  const [solvedCode, setSolvedCode] = useState(""); // the code that was accepted

  const won = submitted?.status === "success";
  const failed = !won && timeLeft <= 0;
  const paused = !ready || learning || explaining;

  // The scene follows the editor, a moment after the player pauses.
  useEffect(() => {
    const t = setTimeout(() => setPreview(code), 120);
    return () => clearTimeout(t);
  }, [code]);

  const live = useMemo(() => level.check(preview, lang), [level, preview, lang]);

  useEffect(() => {
    if (paused || won || failed) return;
    const t = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [paused, won, failed]);

  // A solved snippet moves on by itself once its scene has played.
  const next = useRef(() => {});
  useEffect(() => {
    next.current = () => onNext(seconds - timeLeft);
  });
  useEffect(() => {
    if (!won || learning || explaining) return;
    // A few extra seconds, so there is time to notice "Learn this answer".
    const t = setTimeout(() => next.current(), CELEBRATE[level.empty.step] + 3000);
    return () => clearTimeout(t);
  }, [won, learning, explaining, level]);

  // Tell the restaurant what to show.
  const patience = timeLeft / seconds;
  const mood: Mood = failed
    ? "leaving"
    : won
      ? patience >= 0.5 ? "happy" : "relieved"
      : patience > 0.66 ? "looking" : patience > 0.33 ? "waiting" : "annoyed";
  useEffect(() => {
    onScene({ data: live.scene, mood, served: won, stars, paused });
  }, [onScene, live, mood, won, stars, paused]);

  // A countdown you can hear for the last ten seconds.
  useEffect(() => {
    if (won || timeLeft > 10) return;
    if (timeLeft === 10) play("warning");
    else if (timeLeft > 0) play("tick");
    else play("fail", 5.4); // after she has walked out and the manager has spoken
  }, [timeLeft, won]);

  // A pop whenever the code puts something new in the restaurant.
  const shown = JSON.stringify(live.scene);
  const lastShown = useRef(shown);
  useEffect(() => {
    if (lastShown.current !== shown && shown !== JSON.stringify(level.empty)) play("pop");
    lastShown.current = shown;
  }, [shown, level]);

  const lastKey = useRef(0);

  const submit = () => {
    if (paused || won || failed) return;
    setPreview(code);
    const result = level.check(code, lang);
    setSubmitted(result);
    if (result.status === "success") {
      setSolvedCode(code);
      play("correct");
      play("levelUp", 1.1);
      onSolved();
    } else play(result.status === "warning" ? "almost" : "wrong");
  };

  const last = index === LEVELS.length - 1;
  const feedback = failed ? { status: "error" as const, message: "Time's up! ⏳" } : submitted;

  return (
    <>
        <header className="bar">
          <LanguageMenu value={selected} onChange={onLanguage} />
          <strong>
            {index + 1}/{LEVELS.length} · {level.title} <span className="place">({level.place})</span>
          </strong>
          <span className={timeLeft <= 10 && !won ? "timer low" : "timer"}>⏳ {timeLeft}s</span>
        </header>

      <section className="bottom">
        <div className="task">
          <p>{level.task}</p>
          <div className="task-actions">
            {won && (
              <span className="answer-tip">
                <span className="tip-bubble" role="note">Curious why your code works? Tap here! ✨</span>
                <button className="learn-button answer-button" onClick={() => { play("page"); setExplaining(true); }}>💡 Learn this answer</button>
              </span>
            )}
            <button className="learn-button" onClick={() => { play("page"); setLearning(true); }}>📘 Learn this snippet</button>
          </div>
        </div>
        <CodeEditor
          initialCode={starter}
          lang={lang}
          onChange={(value) => {
            setCode(value);
            if (performance.now() - lastKey.current > 60) {
              lastKey.current = performance.now();
              play("key");
            }
            if (!won) setSubmitted(null);
          }}
          onSubmit={submit}
          readOnly={paused}
        />

        {showAnswer && <pre className="answer">{level.answer[lang]}</pre>}

        <div className={`feedback ${feedback?.status ?? ""}`} role="status" aria-live="polite">
          {won && selected !== lang && "The next snippet will use your new language. "}
          {feedback?.message ??
            (!ready
              ? "Take your time. Nothing moves until you start."
              : live.status === "success" ? "Looks good. Press Serve!" : "The restaurant updates as you type.")}
        </div>

        <footer className="actions">
          {won ? (
            <button className="btn btn-green" onClick={() => { play("tap"); onNext(seconds - timeLeft); }}>
              {last ? "Finish" : "Next level"} →
            </button>
          ) : failed ? (
            <button className="btn btn-green" onClick={() => { play("tap"); onRetry(); }}>Retry this snippet ↻</button>
          ) : ready ? (
            <button className="btn btn-green" onClick={submit}>Serve ▶</button>
          ) : (
            <button className="btn btn-green" onClick={() => { play("tap"); setReady(true); }}>I&apos;m ready, start</button>
          )}
          <button className="btn" onClick={() => { play("tap"); onRestart(); }}>Reset</button>
          <button className="btn btn-orange" onClick={() => { play("page"); setShowAnswer((v) => !v); }}>
            {showAnswer ? "Hide" : "Ans"}
          </button>
        </footer>
      </section>
      {learning && <LearnDialog level={level} lang={lang} onClose={() => setLearning(false)} />}
      {explaining && <AnswerDialog level={level} lang={lang} code={solvedCode} onClose={() => setExplaining(false)} />}
    </>
  );
}

// On phones the on-screen keyboard covers the page without resizing it,
// so size the game to the area that is still visible.
function useVisibleHeight() {
  const state = useState<number>();
  const [, setHeight] = state;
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
  }, [setHeight]);
  return state;
}
