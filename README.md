# Code Kitchen

A coding game set in a restaurant. The menu is the frontend, the waiter is the API
and the kitchen is the backend. Pick JavaScript, Python, Java, C++ or C#, then
finish three timed levels while the restaurant reacts to your code.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. To check a release: `npm run lint && npm run build`.

## Where things are

| File | What it does |
| --- | --- |
| `app/page.tsx` | Screens, timer, level flow |
| `app/game/levels.ts` | Levels, starter code, answers and checks |
| `app/game/interpreter.ts` | Runs player code |
| `app/game/RestaurantScene.tsx` | The animated restaurant |
| `app/game/CodeEditor.tsx` | CodeMirror editor |

## About the languages

Player code is not compiled. `interpreter.ts` understands a small subset of each
language (functions, variables, `if`, loops, text and numbers), does not check
types, and stops endless loops. To add a level, add an entry to `LEVELS` with
starter code and an answer for every language.
