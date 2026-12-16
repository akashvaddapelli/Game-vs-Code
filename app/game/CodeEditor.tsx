"use client";

import { useEffect, useRef } from "react";
import { basicSetup } from "codemirror";
import { EditorState, Prec } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { indentUnit } from "@codemirror/language";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { java } from "@codemirror/lang-java";
import { cpp } from "@codemirror/lang-cpp";
import { oneDark } from "@codemirror/theme-one-dark";
import type { Lang } from "./interpreter";

// C# is close enough to Java for colouring.
const MODES = { javascript, python, java, cpp, csharp: java };

type Props = {
  initialCode: string;
  lang: Lang;
  onChange: (code: string) => void;
  onSubmit: () => void;
};

/** Remount (with a React key) to load different starter code. */
export default function CodeEditor({ initialCode, lang, onChange, onSubmit }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const handlers = useRef({ onChange, onSubmit });

  useEffect(() => {
    handlers.current = { onChange, onSubmit };
  });

  useEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: initialCode,
        extensions: [
          Prec.highest(
            keymap.of([{ key: "Mod-Enter", run: () => (handlers.current.onSubmit(), true) }]),
          ),
          basicSetup,
          keymap.of([indentWithTab]),
          indentUnit.of(lang === "python" ? "    " : "  "),
          MODES[lang](),
          oneDark,
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({
            "aria-label": "Code editor",
            autocorrect: "off",
            autocapitalize: "off",
            spellcheck: "false",
          }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) handlers.current.onChange(u.state.doc.toString());
          }),
        ],
      }),
    });
    return () => view.destroy();
  }, [initialCode, lang]);

  return <div ref={host} className="editor" />;
}
