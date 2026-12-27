import { call, CodeError, parse, type Lang, type Obj } from "./interpreter";

export const LANGUAGES: { id: Lang; label: string }[] = [
  { id: "javascript", label: "JavaScript" },
  { id: "python", label: "Python" },
  { id: "java", label: "Java" },
  { id: "cpp", label: "C++" },
  { id: "csharp", label: "C#" },
];

export const ITEMS = ["Pizza", "Burger", "Pasta"];

export type Status = "success" | "warning" | "error";

// What the restaurant scene draws. It is rebuilt from the code as the player types.
export type SceneData =
  | { step: "menu"; lines: string[] }
  | { step: "order"; method: string; item: string }
  | { step: "slip"; order: string }
  | { step: "check"; decision: string }
  | { step: "hand"; tray: string; chefPizza: string }
  | { step: "response"; status: number; body: string }
  | { step: "rating"; saved: boolean };

export type Step = SceneData["step"];

export type Result = { status: Status; message: string; scene: SceneData };

export type Level = {
  title: string;
  place: string;
  seconds: number;
  task: string;
  starter: Record<Lang, string>;
  answer: Record<Lang, string>;
  empty: SceneData;
  check: (code: string, lang: Lang) => Result;
};

const clip = (v: unknown) => (v === null || v === undefined || v === "" ? "" : String(v).slice(0, 40));

/** Runs a checker and turns any problem in the player's code into a message. */
function guard(empty: SceneData, run: () => Result): Result {
  try {
    return run();
  } catch (e) {
    const message =
      e instanceof CodeError
        ? `${e.line ? `Line ${e.line}: ` : ""}${e.message}`
        : "That code could not be run.";
    return { status: "error", message, scene: empty };
  }
}

const win = (message: string, scene: SceneData): Result => ({ status: "success", message, scene });
const fail = (message: string, scene: SceneData): Result => ({ status: "error", message, scene });

/** Builds the empty function a player fills in, written the way each language does it. */
function starters(
  note: string,
  name: [camel: string, snake: string],
  params: { plain: string; java: string; cpp: string; csharp: string },
  returns: "nothing" | "text" = "nothing",
): Record<Lang, string> {
  const [camel, snake] = name;
  const pascal = camel[0].toUpperCase() + camel.slice(1);
  const type = returns === "text" ? { java: "String", cpp: "string", csharp: "string" } : { java: "void", cpp: "void", csharp: "void" };
  return {
    javascript: `// ${note}\nfunction ${camel}(${params.plain}) {\n  \n}`,
    python: `# ${note}\ndef ${snake}(${params.plain}):\n    `,
    java: `// ${note}\nstatic ${type.java} ${camel}(${params.java}) {\n  \n}`,
    cpp: `// ${note}\n${type.cpp} ${camel}(${params.cpp}) {\n  \n}`,
    csharp: `// ${note}\nstatic ${type.csharp} ${pascal}(${params.csharp}) {\n  \n}`,
  };
}

const fnName = (lang: Lang, camel: string, snake: string) =>
  lang === "python" ? snake : lang === "csharp" ? camel[0].toUpperCase() + camel.slice(1) : camel;

/** The same lines in every language; Python just drops the semicolons. */
const lines = (...rows: string[]): Record<Lang, string> => {
  const c = rows.map((r) => r + ";").join("\n");
  return { javascript: c, python: rows.join("\n"), java: c, cpp: c, csharp: c };
};

const emptyMenu: SceneData = { step: "menu", lines: ["", "", ""] };
const emptyOrder: SceneData = { step: "order", method: "", item: "" };
const emptySlip: SceneData = { step: "slip", order: "" };
const emptyCheck: SceneData = { step: "check", decision: "" };
const emptyHand: SceneData = { step: "hand", tray: "", chefPizza: "Pizza" };
const emptyResponse: SceneData = { step: "response", status: 0, body: "" };

const emptyRating: SceneData = { step: "rating", saved: false };

const ifElse = `if (kitchen.ready > 0) {
  return "Serve it";
} else {
  return "Make it";
}`;

export const LEVELS: Level[] = [
  {
    title: "The Menu",
    place: "Frontend",
    seconds: 90,
    task: 'Make menuLine return "Item: " followed by the item, e.g. "Item: Pizza".',
    starter: {
      javascript: `function menuLine(item) {
  return
}`,
      python: `def menu_line(item):
    return `,
      java: `static String menuLine(String item) {
  return
}`,
      cpp: `string menuLine(string item) {
  return
}`,
      csharp: `static string MenuLine(string item) {
  return
}`,
    },
    answer: {
      javascript: "return `Item: ${item}`;",
      python: 'return f"Item: {item}"',
      java: 'return "Item: " + item;',
      cpp: 'return "Item: " + item;',
      csharp: 'return $"Item: {item}";',
    },
    empty: emptyMenu,
    check: (code, lang) =>
      guard(emptyMenu, () => {
        const program = parse(code, lang);
        const name = lang === "python" ? "menu_line" : lang === "csharp" ? "MenuLine" : "menuLine";
        const lines = ITEMS.map((item) => clip(call(program, name, [item])));
        const scene: SceneData = { step: "menu", lines };
        if (ITEMS.every((item, i) => lines[i] === `Item: ${item}`))
          return { status: "success", message: "Perfect! 🎉", scene };
        if (ITEMS.every((item, i) => lines[i] === item))
          return { status: "warning", message: 'Good mapping 👍 Now add "Item: " in front.', scene };
        return { status: "error", message: "Incorrect logic. Try again 👀", scene };
      }),
  },
  {
    title: "The Order",
    place: "Request",
    seconds: 90,
    task: 'Build her request: set req.method to "POST" and req.item to "Pizza".',
    starter: starters("req.method   req.item", ["sendOrder", "send_order"], {
      plain: "req", java: "Request req", cpp: "Request& req", csharp: "Request req",
    }),
    answer: lines('req.method = "POST"', 'req.item = "Pizza"'),
    empty: emptyOrder,
    check: (code, lang) =>
      guard(emptyOrder, () => {
        const req: Obj = { method: "", item: "" };
        call(parse(code, lang), fnName(lang, "sendOrder", "send_order"), [req]);
        const scene: SceneData = { step: "order", method: clip(req.method), item: clip(req.item) };
        if (req.method !== "POST") return fail('A new order is sent with req.method = "POST".', scene);
        if (req.item !== "Pizza") return fail('She wants a pizza: req.item should be "Pizza".', scene);
        return win("Request sent 📨", scene);
      }),
  },
  {
    title: "To the Chef",
    place: "Server",
    seconds: 75,
    task: "Give the chef the order: copy the item on the slip into chef.order.",
    starter: starters("slip.item   chef.order", ["passToChef", "pass_to_chef"], {
      plain: "slip, chef", java: "Slip slip, Chef chef", cpp: "Slip slip, Chef& chef", csharp: "Slip slip, Chef chef",
    }),
    answer: lines("chef.order = slip.item"),
    empty: emptySlip,
    check: (code, lang) =>
      guard(emptySlip, () => {
        const program = parse(code, lang);
        const pass = (item: string) => {
          const chef: Obj = { order: "" };
          call(program, fnName(lang, "passToChef", "pass_to_chef"), [{ item }, chef]);
          return chef.order;
        };
        const order = pass("Pizza");
        const scene: SceneData = { step: "slip", order: clip(order) };
        if (order !== "Pizza" || pass("Pasta") !== "Pasta")
          return fail("Use slip.item, so the chef gets whatever is on the slip.", scene);
        return win("The chef has the slip 👨‍🍳", scene);
      }),
  },
  {
    title: "Pizza Check",
    place: "Backend",
    seconds: 150,
    task: 'If kitchen.ready is more than 0, return "Serve it". Otherwise (else) return "Make it".',
    starter: starters("kitchen.ready = pizzas on the counter", ["checkPizza", "check_pizza"], {
      plain: "kitchen", java: "Kitchen kitchen", cpp: "Kitchen kitchen", csharp: "Kitchen kitchen",
    }, "text"),
    answer: {
      javascript: ifElse,
      python: 'if kitchen.ready > 0:\n    return "Serve it"\nelse:\n    return "Make it"',
      java: ifElse,
      cpp: ifElse,
      csharp: ifElse,
    },
    empty: emptyCheck,
    check: (code, lang) =>
      guard(emptyCheck, () => {
        const program = parse(code, lang);
        const ask = (ready: number) => call(program, fnName(lang, "checkPizza", "check_pizza"), [{ ready }]);
        const none = ask(0); // the counter is empty tonight
        const scene: SceneData = { step: "check", decision: clip(none) };
        if (none !== "Make it") return fail('With nothing ready, return "Make it".', scene);
        if (ask(2) !== "Serve it") return fail('When a pizza is ready, return "Serve it".', scene);
        return win("Fresh pizza on the way 🔥", scene);
      }),
  },
  {
    title: "Handover",
    place: "Server",
    seconds: 90,
    task: 'Move the pizza: put chef.pizza on waiter.tray, then set chef.pizza to "".',
    starter: starters("chef.pizza   waiter.tray", ["handOver", "hand_over"], {
      plain: "chef, waiter", java: "Chef chef, Waiter waiter", cpp: "Chef& chef, Waiter& waiter", csharp: "Chef chef, Waiter waiter",
    }),
    answer: lines("waiter.tray = chef.pizza", 'chef.pizza = ""'),
    empty: emptyHand,
    check: (code, lang) =>
      guard(emptyHand, () => {
        const chef: Obj = { pizza: "Pizza" };
        const waiter: Obj = { tray: "" };
        call(parse(code, lang), fnName(lang, "handOver", "hand_over"), [chef, waiter]);
        const scene: SceneData = { step: "hand", tray: clip(waiter.tray), chefPizza: clip(chef.pizza) };
        if (waiter.tray !== "Pizza") return fail("The waiter's tray should get chef.pizza.", scene);
        if (chef.pizza !== "") return fail('The chef gave it away, so set chef.pizza to "".', scene);
        return win("The waiter has the pizza 🍕", scene);
      }),
  },
  {
    title: "Serve It",
    place: "Response",
    seconds: 90,
    task: "Send the response: set res.status to 200 and res.body to the tray.",
    starter: starters("res.status   res.body   tray", ["sendResponse", "send_response"], {
      plain: "res, tray", java: "Response res, String tray", cpp: "Response& res, string tray", csharp: "Response res, string tray",
    }),
    answer: lines("res.status = 200", "res.body = tray"),
    empty: emptyResponse,
    check: (code, lang) =>
      guard(emptyResponse, () => {
        const program = parse(code, lang);
        const send = (tray: string) => {
          const res: Obj = { status: 0, body: "" };
          call(program, fnName(lang, "sendResponse", "send_response"), [res, tray]);
          return res;
        };
        const res = send("Pizza");
        const scene: SceneData = { step: "response", status: Number(res.status) || 0, body: clip(res.body) };
        if (res.status !== 200) return fail("res.status should be 200 (OK).", scene);
        if (res.body !== "Pizza" || send("Pasta").body !== "Pasta")
          return fail("res.body should be whatever is on the tray.", scene);
        return win("200 OK. Order served! 🎉", scene);
      }),
  },
  {
    title: "The Rating",
    place: "Database",
    seconds: 90,
    task: "She has eaten and is ready to rate you. Save it: set review.stars to stars.",
    starter: starters("review.stars   stars", ["saveRating", "save_rating"], {
      plain: "review, stars", java: "Review review, int stars", cpp: "Review& review, int stars", csharp: "Review review, int stars",
    }),
    answer: lines("review.stars = stars"),
    empty: emptyRating,
    check: (code, lang) =>
      guard(emptyRating, () => {
        const program = parse(code, lang);
        const save = (stars: number) => {
          const review: Obj = { stars: 0 };
          call(program, fnName(lang, "saveRating", "save_rating"), [review, stars]);
          return review.stars;
        };
        // Two different ratings, so a fixed number does not pass.
        const saved = save(5) === 5 && save(3) === 3;
        const scene: SceneData = { step: "rating", saved };
        if (!saved) return fail("Save whatever stars she gives into review.stars.", scene);
        return win("Rating saved ⭐", scene);
      }),
  },
];
