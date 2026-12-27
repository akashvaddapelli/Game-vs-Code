"use client";

import { useEffect, useMemo, useRef } from "react";
import type { Lang } from "./interpreter";
import { explain } from "./explain";
import { LANGUAGES, type Level } from "./levels";

type Props = { level: Level; lang: Lang; code: string; onClose: () => void };

/** "Learn this answer": walks through the code the player submitted, line by line. */
export default function AnswerDialog({ level, lang, code, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const language = LANGUAGES.find((l) => l.id === lang)!.label;
  const info = useMemo(() => explain(level.empty.step, code, lang), [level, code, lang]);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="learn" onClose={onClose} aria-labelledby="answer-title">
      <header>
        <h2 id="answer-title">Why your answer works: {level.title}</h2>
        <button className="btn" onClick={() => dialog.current?.close()}>Close</button>
      </header>
      <div className="learn-body">
        <p className="note">The game is paused while this is open.</p>
        {!info ? (
          <p>Sorry, this answer could not be walked through. Try the &quot;Learn this snippet&quot; lesson instead.</p>
        ) : (
          <>
            <p>{info.big}</p>
            <h3>Your code ({language})</h3>
            <pre className="numbered">
              {info.source.map((row, i) => (
                <span key={i} className="row"><span className="num">{i + 1}</span>{row || " "}{"\n"}</span>
              ))}
            </pre>
            <p>
              Reading code is easier when you play computer: go one line at a time, and keep track of what every value
              is right now. That is what the steps below do.
            </p>

            {info.scenarios.map((s, n) => (
              <section key={n} className="run">
                <h3>{s.quick ? "Check it again" : `Walk-through${info.scenarios.filter((x) => !x.quick).length > 1 ? ` ${n + 1}` : ""}`}: {s.title}</h3>
                {!s.quick && (
                  <>
                    <p>The game calls <code>{info.fn}</code> with:</p>
                    <ul className="memory">{s.setup.map((m) => <li key={m}><code>{m}</code></li>)}</ul>
                    {s.guess.question && (
                      <details className="guess">
                        <summary>🤔 Guess first: {s.guess.question}</summary>
                        <p>It ends with <strong>{s.guess.answer}</strong>. Now see how it gets there.</p>
                      </details>
                    )}
                    <ol className="steps">
                      {s.steps.map((st, i) => (
                        <li key={i}>
                          <div className="step-head"><span className="badge-line">Line {st.line}</span> <strong>{st.title}</strong></div>
                          <pre className="source">{st.source}</pre>
                          <p>{st.text}</p>
                          {st.memory.length > 0 && (
                            <ul className="memory" aria-label="Values now">
                              {st.memory.map((m) => <li key={m}><code>{m}</code></li>)}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ol>
                  </>
                )}
                <p className={s.ok ? "verdict ok" : "verdict"}>
                  {s.quick ? "Result" : "Result"}: {s.shown}. The game wanted {s.wanted}. {s.ok ? "✓ Match." : "Not a match."}
                </p>
              </section>
            ))}

            <h3>Why this works</h3>
            <p>{info.insight}</p>
          </>
        )}
      </div>
    </dialog>
  );
}
