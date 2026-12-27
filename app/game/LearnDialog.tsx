"use client";

import { useEffect, useRef } from "react";
import type { Lang } from "./interpreter";
import { fill, LANGUAGE_NOTES, lesson } from "./learn";
import { LANGUAGES, type Level } from "./levels";

type Props = { level: Level; lang: Lang; onClose: () => void };

export default function LearnDialog({ level, lang, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { what, problem, how, solutions } = lesson(level.empty.step, lang);
  const language = LANGUAGES.find((l) => l.id === lang)!.label;
  // Explain this snippet's own first line, not just the language in general.
  const signature = level.starter[lang].split("\n").find((row) => /\w\s*\(/.test(row) && !/^\s*(\/\/|#)/.test(row))!;
  const [, name, list] = signature.match(/(\w+)\s*\(([^)]*)\)/)!;
  const inputs = list.split(",").map((p) => p.trim().split(/[\s&*]+/).pop()).join(" and ");
  const givesText = level.empty.step === "menu" || level.empty.step === "check";

  // A modal <dialog> traps focus and closes with Escape on its own.
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="learn" onClose={onClose} aria-labelledby="learn-title">
      <header>
        <h2 id="learn-title">{level.title} in {language}</h2>
        <button className="btn" onClick={() => dialog.current?.close()}>Close</button>
      </header>
      <div className="learn-body">
        <p className="note">The game is paused while this is open.</p>
        <h3>What this snippet is</h3>
        <p>{what}</p>
        <h3>What it means in {language}</h3>
        <p>{LANGUAGE_NOTES[lang]}</p>
        <pre>{level.starter[lang]}</pre>
        <p>
          Here, <code>{signature.replace(/\s*\{\s*$/, "")}</code> defines a function called <strong>{name}</strong>. It receives{" "}
          <strong>{inputs}</strong>{" "}
          {givesText ? "and gives back a piece of text with return." : "and gives nothing back: it does its job by changing fields."}
        </p>
        <h3>The problem it solves</h3>
        <p>{problem}</p>
        <h3>How to solve it</h3>
        <p>{how}</p>
        <h3>{solutions.length} ways to solve it</h3>
        <p>Other spellings work too. These are the main approaches.</p>
        {solutions.map((s, i) => (
          <section key={s.name}>
            <h4>{i + 1}. {s.name}</h4>
            <pre>{fill(level.starter[lang], s.code, lang)}</pre>
            <p><strong>Why it works:</strong> {s.why}</p>
          </section>
        ))}
      </div>
    </dialog>
  );
}
