"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Lang } from "./interpreter";
import { BADGES } from "./badges";
import { LANGUAGES } from "./levels";
import { play } from "./sound";

type Props = { value: Lang; onChange: (lang: Lang) => void };

/** A themed language dropdown: a pill that opens a card list with the language badges. */
export default function LanguageMenu({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useId();
  const current = LANGUAGES.findIndex((l) => l.id === value);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const show = () => {
    setActive(current);
    setOpen(true);
  };
  const pick = (i: number) => {
    setOpen(false);
    button.current?.focus();
    if (LANGUAGES[i].id !== value) {
      play("tap");
      onChange(LANGUAGES[i].id);
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    const last = LANGUAGES.length - 1;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        show();
      }
      return;
    }
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
    else if (e.key === "Tab") setOpen(false);
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(last, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(last); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(active); }
  };

  const shown = LANGUAGES[current];
  return (
    <div className="lm" ref={root} onKeyDown={onKey}>
      <button
        ref={button}
        type="button"
        className={open ? "lm-button open" : "lm-button"}
        aria-label="Coding language"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={list}
        onClick={() => (open ? setOpen(false) : show())}
      >
        <span className="lm-badge" style={{ background: BADGES[value].color }} aria-hidden>{BADGES[value].tag}</span>
        <span className="lm-label">{shown.label}</span>
        <svg className="lm-chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden>
          <path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <ul id={list} className="lm-list" role="listbox" aria-label="Coding language" aria-activedescendant={`${list}-${active}`} tabIndex={-1}>
          {LANGUAGES.map((l, i) => (
            <li
              key={l.id}
              id={`${list}-${i}`}
              role="option"
              aria-selected={l.id === value}
              className={`lm-option${i === active ? " active" : ""}${l.id === value ? " selected" : ""}`}
              style={{ animationDelay: `${i * 30}ms` }}
              onPointerEnter={() => setActive(i)}
              onClick={() => pick(i)}
            >
              <span className="lm-badge" style={{ background: BADGES[l.id].color }} aria-hidden>{BADGES[l.id].tag}</span>
              <span className="lm-text">
                <span className="lm-name">{l.label}</span>
                <span className="lm-about">{BADGES[l.id].about}</span>
              </span>
              {l.id === value && (
                <svg className="lm-check" width="16" height="16" viewBox="0 0 16 16" aria-hidden>
                  <path d="m3 8.5 3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
