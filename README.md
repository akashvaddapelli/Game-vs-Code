# Code Kitchen

A coding game set in a restaurant. The menu is the frontend, the waiter is the API
and the kitchen is the backend. Pick JavaScript, Python, Java, C++ or C#, then
follow one order through seven timed steps:
menu, request, chef, pizza check, handover, response and rating. A guest walks in during an intro, then reacts to your code
(drawn in SVG, animated with GSAP). Scene and characters: `app/game/RestaurantScene.tsx` and `Person.tsx`.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. To check a release: `npm run lint && npm run build`.

## Playing a step

Each step opens on hold: the timer and characters wait and the code is read-only
until **I'm ready, start**. **Learn this snippet** explains it (`app/game/learn.ts`).
A solved step moves on by itself.

## Sound

All sounds are generated in the browser (`app/game/synth.ts`), so there are no
audio files or licences. `sound.ts` handles the unlock tap, mute and volume.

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
