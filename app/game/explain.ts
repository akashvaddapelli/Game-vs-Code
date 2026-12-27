// "Learn this answer": explains the code the player actually submitted.
// The code is run on real inputs with the interpreter, and every line that runs is reported
// with the values it saw. This follows what research on teaching beginners suggests:
// predict first, trace one line at a time, keep the values in view, then say why it works.
import { call, parse, type Lang, type TraceStep, type Value } from "./interpreter";
import type { Step } from "./levels";

export type StepOut = { line: number; source: string; title: string; text: string; memory: string[] };
export type ScenarioOut = {
  title: string;
  setup: string[];
  guess: { question: string; answer: string };
  steps: StepOut[];
  shown: string;
  wanted: string;
  ok: boolean;
  quick: boolean; // only the result is shown, not the steps
};
export type Explanation = {
  fn: string;
  source: string[];
  big: string;
  scenarios: ScenarioOut[];
  insight: string;
};

type Obj = { [field: string]: Value };

const fmt = (v: Value | undefined, lang: Lang): string => {
  if (v === undefined) return "nothing yet";
  if (v === null) return lang === "python" ? "None" : "null";
  if (typeof v === "boolean") return lang === "python" ? (v ? "True" : "False") : String(v);
  if (typeof v === "string") return JSON.stringify(v);
  if (typeof v === "object")
    return `{ ${Object.entries(v).map(([k, x]) => `${k}: ${fmt(x, lang)}`).join(", ")} }`;
  return String(v);
};

/** "the text "Pizza"", "the number 200", "empty text """ */
const say = (v: Value | undefined, lang: Lang): string => {
  if (typeof v === "string") return v === "" ? 'empty text ("")' : `the text ${fmt(v, lang)}`;
  if (typeof v === "number") return `the number ${v}`;
  return fmt(v, lang);
};

type Run = {
  title: string;
  args: () => Value[];
  quick?: boolean;
  guess: string;
  outcome: (p: string[], args: Value[], ret: Value) => { shown: string; wanted: string; ok: boolean };
};

const o = (v: Value | undefined) => v as Obj;

const SCENES: Record<Step, { big: string; insight: string; runs: Run[] }> = {
  menu: {
    big: "Your function receives one dish name and hands back the line that goes on the menu.",
    insight:
      'The label "Item: " is the same every time, while item changes with the dish. Your code joins them at the moment the function is called, so one function makes the right line for Pizza, Burger and Pasta. Typing "Item: Pizza" straight into the code would only be right for the first line.',
    runs: [
      {
        title: 'The game asks for the menu line of "Pizza"',
        args: () => ["Pizza"],
        guess: "What will your function hand back?",
        outcome: (_p, _a, r) => ({ shown: fmt(r, "javascript"), wanted: '"Item: Pizza"', ok: r === "Item: Pizza" }),
      },
      ...["Burger", "Pasta"].map((dish): Run => ({
        title: `Same code, different dish: "${dish}"`,
        args: () => [dish],
        quick: true,
        guess: "",
        outcome: (_p, _a, r) => ({ shown: fmt(r, "javascript"), wanted: `"Item: ${dish}"`, ok: r === `Item: ${dish}` }),
      })),
    ],
  },
  order: {
    big: "Your function fills in the request the waiter carries to the kitchen.",
    insight:
      'Each line of your code stores one value in one field of the request. Nothing else happens: the game just looks at the request afterwards and finds "POST" in method and "Pizza" in item. The quotes matter, because "POST" is text, and text is compared letter for letter.',
    runs: [
      {
        title: "The game hands your function an empty request",
        args: () => [{ method: "", item: "" }],
        guess: "What will be inside the request when your function ends?",
        outcome: (p, a) => ({
          shown: `${p[0]}.method is ${fmt(o(a[0]).method, "javascript")} and ${p[0]}.item is ${fmt(o(a[0]).item, "javascript")}`,
          wanted: `${p[0]}.method is "POST" and ${p[0]}.item is "Pizza"`,
          ok: o(a[0]).method === "POST" && o(a[0]).item === "Pizza",
        }),
      },
    ],
  },
  slip: {
    big: "Your function copies the dish from the waiter's slip to the chef.",
    insight:
      'Your code never writes "Pizza" itself. It copies whatever is on the slip into the chef\'s order, so the same code serves Pizza, Pasta or anything else. That is how data moves between parts of a program.',
    runs: [
      {
        title: 'The slip says "Pizza" and the chef has no order yet',
        args: (): Value[] => [{ item: "Pizza" }, { order: "" }],
        guess: "What will the chef's order be at the end?",
        outcome: (p, a) => ({ shown: `${p[1]}.order is ${fmt(o(a[1]).order, "javascript")}`, wanted: `${p[1]}.order is "Pizza"`, ok: o(a[1]).order === "Pizza" }),
      },
      {
        title: 'Same code, the slip says "Pasta"',
        args: (): Value[] => [{ item: "Pasta" }, { order: "" }],
        quick: true,
        guess: "",
        outcome: (p, a) => ({ shown: `${p[1]}.order is ${fmt(o(a[1]).order, "javascript")}`, wanted: `${p[1]}.order is "Pasta"`, ok: o(a[1]).order === "Pasta" }),
      },
    ],
  },
  check: {
    big: "Your function looks at the counter and answers with one of two sentences.",
    insight:
      'The test decides everything. With 0 pizzas it is false, so the "Make it" path runs. With 2 it is true, so the "Serve it" path runs. Only one path runs each time, and your code is right because it answers correctly for both cases.',
    runs: [0, 2].map((ready): Run => ({
      title: ready === 0 ? "The counter is empty (0 pizzas ready)" : "Two pizzas are ready on the counter",
      args: () => [{ ready }],
      guess: ready === 0 ? "With 0 pizzas ready, what will your function hand back?" : "With 2 pizzas ready, what will it hand back this time?",
      outcome: (_p, _a, r) => {
        const want = ready === 0 ? "Make it" : "Serve it";
        return { shown: fmt(r, "javascript"), wanted: `"${want}"`, ok: r === want };
      },
    })),
  },
  hand: {
    big: "Your function moves the pizza from the chef to the waiter.",
    insight:
      'Moving something means two things happen: the receiver gets it, and the giver is left with nothing (""). Order matters. The value has to be copied (or saved in a variable) before the chef\'s side is emptied, or there would be nothing left to copy.',
    runs: [
      {
        title: "The chef holds a pizza and the waiter's tray is empty",
        args: (): Value[] => [{ pizza: "Pizza" }, { tray: "" }],
        guess: "Who has the pizza when your function ends?",
        outcome: (p, a) => ({
          shown: `${p[1]}.tray is ${fmt(o(a[1]).tray, "javascript")} and ${p[0]}.pizza is ${fmt(o(a[0]).pizza, "javascript")}`,
          wanted: `${p[1]}.tray is "Pizza" and ${p[0]}.pizza is ""`,
          ok: o(a[1]).tray === "Pizza" && o(a[0]).pizza === "",
        }),
      },
    ],
  },
  response: {
    big: "Your function builds the answer the server sends back: a status code and the food.",
    insight:
      "200 is a number (no quotes) and it means \"OK\". The body is whatever the tray holds, so your code works for Pizza, Pasta or anything else the waiter carries. The status says how it went, and the body is the actual thing.",
    runs: [
      {
        title: 'The tray holds "Pizza" and the response is still blank',
        args: () => [{ status: 0, body: "" }, "Pizza"],
        guess: "What will the response contain at the end?",
        outcome: (p, a) => ({
          shown: `${p[0]}.status is ${fmt(o(a[0]).status, "javascript")} and ${p[0]}.body is ${fmt(o(a[0]).body, "javascript")}`,
          wanted: `${p[0]}.status is 200 and ${p[0]}.body is "Pizza"`,
          ok: o(a[0]).status === 200 && o(a[0]).body === "Pizza",
        }),
      },
      {
        title: 'Same code, the tray holds "Pasta"',
        args: () => [{ status: 0, body: "" }, "Pasta"],
        quick: true,
        guess: "",
        outcome: (p, a) => ({
          shown: `${p[0]}.status is ${fmt(o(a[0]).status, "javascript")} and ${p[0]}.body is ${fmt(o(a[0]).body, "javascript")}`,
          wanted: `${p[0]}.status is 200 and ${p[0]}.body is "Pasta"`,
          ok: o(a[0]).status === 200 && o(a[0]).body === "Pasta",
        }),
      },
    ],
  },
  rating: {
    big: "Your function saves the stars she gives into the review.",
    insight:
      "Your code stores the stars value that was passed in, not a fixed number. That is why it works for a 5 and for a 3. If you had typed a number yourself, one of the two would have been wrong.",
    runs: [
      {
        title: "She gives 5 stars and the review is blank",
        args: () => [{ stars: 0 }, 5],
        guess: "What will the review hold at the end?",
        outcome: (p, a) => ({ shown: `${p[0]}.stars is ${fmt(o(a[0]).stars, "javascript")}`, wanted: `${p[0]}.stars is 5`, ok: o(a[0]).stars === 5 }),
      },
      {
        title: "Same code, she gives 3 stars",
        args: () => [{ stars: 0 }, 3],
        quick: true,
        guess: "",
        outcome: (p, a) => ({ shown: `${p[0]}.stars is ${fmt(o(a[0]).stars, "javascript")}`, wanted: `${p[0]}.stars is 3`, ok: o(a[0]).stars === 3 }),
      },
    ],
  },
};

const readList = (t: TraceStep, lang: Lang) => (t.reads ?? []).map((r) => `${r.label} is ${fmt(r.value, lang)}`).join(", ");

/** Turns one executed line into plain words plus the values it touched. */
function stepOut(t: TraceStep, source: string, lang: Lang, firstAssign: boolean): StepOut {
  const base = { line: t.line, source };
  if (t.kind === "if") {
    const c = t.cond!;
    const look = readList({ ...t, reads: c.reads }, lang);
    const verdict = c.filled ? `${c.filled} is ${c.result ? "true" : "false"}.` : `That is ${c.result ? "true" : "false"}.`;
    const branch = c.result
      ? "So the game goes inside the if block."
      : t.hasElse ? "So the game skips the if block and jumps to the else part." : "So the game skips the if block and carries on below it.";
    return {
      ...base,
      title: "A yes/no question",
      text: `Asks: is ${c.text}? ${look ? `Right now ${look}. ` : ""}${verdict} ${branch}`,
      memory: c.reads.map((r) => `${r.label} = ${fmt(r.value, lang)}`),
    };
  }
  if (t.kind === "return") {
    const end = " return hands that answer back to the game and ends the function here, so no later line runs.";
    let text: string;
    if (t.cond) {
      const c = t.cond;
      text = `Picks one of two answers. Is ${c.text}? ${c.filled ? `${c.filled} is ${c.result ? "true" : "false"}` : c.result ? "True" : "False"}, so it takes the ${t.chose === "yes" ? "first" : "second"} answer, ${fmt(t.value, lang)}.${end}`;
    } else if (t.shape === "template") {
      text = `Fills the slots in the text with the values they hold (${readList(t, lang)}). The text becomes ${fmt(t.value, lang)}.${end}`;
    } else if (t.shape === "read") {
      text = `Looks at ${t.reads![0].label}, which holds ${say(t.value, lang)}, and hands that back.${end}`;
    } else if (t.shape === "literal") {
      text = `Hands back ${say(t.value, lang)}, the same answer every time this line runs.${end}`;
    } else {
      text = `Plugs in the current values (${readList(t, lang) || "none needed"}) and works out ${fmt(t.value, lang)}.${end}`;
    }
    return { ...base, title: "The answer", text, memory: [`answer = ${fmt(t.value, lang)}`] };
  }

  // assignment
  const target = t.target!;
  const field = target.includes(".") ? target.split(".").pop()! : "";
  const owner = field ? target.slice(0, target.length - field.length - 1) : "";
  const into = field ? `the ${field} field of ${owner}` : `${target}`;
  let text: string;
  const isNew = !!t.declare && !field && t.before === undefined; // Python marks every assignment as one
  if (isNew) {
    text = `Creates a new variable called ${target} (a labelled box) and puts ${say(t.value, lang)} in it.`;
  } else if (t.op !== "=") {
    text = `Adds onto ${target}. It was ${fmt(t.before, lang)}, and the new part is glued on, so it becomes ${fmt(t.value, lang)}.`;
  } else if (t.shape === "literal") {
    text = `Stores ${say(t.value, lang)} in ${into}.`;
  } else if (t.shape === "read") {
    text = `Looks at ${t.reads![0].label}, which holds ${say(t.value, lang)}, and stores a copy of it in ${into}.`;
  } else if (t.shape === "template") {
    text = `Fills the slots in the text with the values they hold (${readList(t, lang)}) and stores the result, ${fmt(t.value, lang)}, in ${into}.`;
  } else {
    text = `Works out the right side using ${readList(t, lang) || "the values written there"}, which gives ${fmt(t.value, lang)}, and stores it in ${into}.`;
  }
  if (firstAssign && !isNew && t.op === "=") text += " The = sign does not mean \"equal\" here. It means \"store the right side into the left side\".";
  const memory = t.before === undefined || isNew ? [`${target} = ${fmt(t.value, lang)}`] : [`${target}: ${fmt(t.before, lang)} → ${fmt(t.value, lang)}`];
  return { ...base, title: isNew ? "A new variable" : "Storing a value", text, memory };
}

export function explain(step: Step, code: string, lang: Lang): Explanation | null {
  try {
    const program = parse(code, lang);
    const [fn, func] = [...program.funcs][0];
    const source = code.replace(/\r/g, "").split("\n");
    const scene = SCENES[step];
    const scenarios: ScenarioOut[] = [];
    for (const run of scene.runs) {
      const args = run.args();
      const setup = func.params.map((p, i) => `${p} = ${fmt(args[i], lang)}`);
      const raw: TraceStep[] = [];
      const ret = call(program, fn, args, run.quick ? undefined : (s) => raw.length < 40 && raw.push(s));
      let seenAssign = false;
      const steps = raw.map((s) => {
        const out = stepOut(s, (source[s.line - 1] ?? "").trim(), lang, !seenAssign && s.kind === "assign");
        if (s.kind === "assign") seenAssign = true;
        return out;
      });
      const { shown, wanted, ok } = run.outcome(func.params, args, ret);
      scenarios.push({
        title: run.title,
        setup,
        guess: { question: run.guess, answer: shown },
        steps,
        shown,
        wanted,
        ok,
        quick: !!run.quick,
      });
    }
    return { fn, source, big: scene.big, scenarios, insight: scene.insight };
  } catch {
    return null;
  }
}
