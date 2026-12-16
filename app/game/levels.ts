import { call, CodeError, parse, type Lang, type Obj } from "./interpreter";

export const LANGUAGES: { id: Lang; label: string }[] = [
  { id: "javascript", label: "JavaScript" },
  { id: "python", label: "Python" },
  { id: "java", label: "Java" },
  { id: "cpp", label: "C++" },
  { id: "csharp", label: "C#" },
];

export const ITEMS = ["Pizza", "Burger", "Pasta"];
export const PANTRY = { dough: 2, cheese: 2 };

export type Status = "success" | "warning" | "error";

// What the restaurant scene draws. It is rebuilt from the code as the player types.
export type SceneData =
  | { level: 1; lines: string[] }
  | { level: 2; status: number; message: string }
  | { level: 3; dough: number; cheese: number; dish: string };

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

const emptyMenu: SceneData = { level: 1, lines: ["", "", ""] };
const emptyOrder: SceneData = { level: 2, status: 0, message: "" };
const emptyKitchen: SceneData = { level: 3, ...PANTRY, dish: "" };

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
        const scene: SceneData = { level: 1, lines };
        if (ITEMS.every((item, i) => lines[i] === `Item: ${item}`))
          return { status: "success", message: "Perfect! 🎉", scene };
        if (ITEMS.every((item, i) => lines[i] === item))
          return { status: "warning", message: 'Good mapping 👍 Now add "Item: " in front.', scene };
        return { status: "error", message: "Incorrect logic. Try again 👀", scene };
      }),
  },
  {
    title: "The Waiter",
    place: "API",
    seconds: 120,
    task: 'If req.item is "Pizza", set res.status to 200 and res.message to "Order sent to kitchen".',
    starter: {
      javascript: `// req = { item: "Pizza" }   res = { status, message }
function handleOrder(req, res) {
  if (req.item === "Pizza") {

  }
}`,
      python: `# req.item   res.status   res.message
def handle_order(req, res):
    if req.item == "Pizza":
        `,
      java: `// req.item   res.status   res.message
static void handleOrder(Request req, Response res) {
  if (req.item.equals("Pizza")) {

  }
}`,
      cpp: `// req.item   res.status   res.message
void handleOrder(Request req, Response& res) {
  if (req.item == "Pizza") {

  }
}`,
      csharp: `// req.item   res.status   res.message
static void HandleOrder(Request req, Response res) {
  if (req.item == "Pizza") {

  }
}`,
    },
    answer: {
      javascript: 'res.status = 200;\nres.message = "Order sent to kitchen";',
      python: 'res.status = 200\nres.message = "Order sent to kitchen"',
      java: 'res.status = 200;\nres.message = "Order sent to kitchen";',
      cpp: 'res.status = 200;\nres.message = "Order sent to kitchen";',
      csharp: 'res.status = 200;\nres.message = "Order sent to kitchen";',
    },
    empty: emptyOrder,
    check: (code, lang) =>
      guard(emptyOrder, () => {
        const program = parse(code, lang);
        const name =
          lang === "python" ? "handle_order" : lang === "csharp" ? "HandleOrder" : "handleOrder";
        const send = (item: string) => {
          const res: Obj = { status: 0, message: "" };
          call(program, name, [{ item }, res]);
          return res;
        };
        const res = send("Pizza");
        const scene: SceneData = {
          level: 2,
          status: Number(res.status) || 0,
          message: clip(res.message),
        };
        const fail = (message: string): Result => ({ status: "error", message, scene });
        if (res.message !== "Order sent to kitchen") return fail('res.message should be "Order sent to kitchen".');
        if (res.status !== 200) return fail("res.status should be 200.");
        if (send("Sushi").message === "Order sent to kitchen")
          return fail('Only send the order when the item is "Pizza".');
        return { status: "success", message: "API Success 🚀", scene };
      }),
  },
  {
    title: "The Kitchen",
    place: "Backend",
    seconds: 180,
    task: 'If there is dough and cheese, use 1 of each and return "Pizza ready". Otherwise return "Out of stock".',
    starter: {
      javascript: `// pantry = { dough, cheese }
function cookOrder(order, pantry) {

}`,
      python: `# pantry.dough   pantry.cheese
def cook_order(order, pantry):
    `,
      java: `// pantry.dough   pantry.cheese
static String cookOrder(String order, Pantry pantry) {

}`,
      cpp: `// pantry.dough   pantry.cheese
string cookOrder(string order, Pantry& pantry) {

}`,
      csharp: `// pantry.dough   pantry.cheese
static string CookOrder(string order, Pantry pantry) {

}`,
    },
    answer: {
      javascript: cAnswer(),
      python: `if pantry.dough > 0 and pantry.cheese > 0:
    pantry.dough -= 1
    pantry.cheese -= 1
    return "Pizza ready"
return "Out of stock"`,
      java: cAnswer(),
      cpp: cAnswer(),
      csharp: cAnswer(),
    },
    empty: emptyKitchen,
    check: (code, lang) =>
      guard(emptyKitchen, () => {
        const program = parse(code, lang);
        const name = lang === "python" ? "cook_order" : lang === "csharp" ? "CookOrder" : "cookOrder";
        const cook = (dough: number, cheese: number) => {
          const pantry: Obj = { dough, cheese };
          const dish = call(program, name, ["Pizza", pantry]);
          return { dish, dough: Number(pantry.dough), cheese: Number(pantry.cheese) };
        };
        const full = cook(PANTRY.dough, PANTRY.cheese);
        const scene: SceneData = { level: 3, dough: full.dough, cheese: full.cheese, dish: clip(full.dish) };
        const fail = (message: string): Result => ({ status: "error", message, scene });
        if (full.dish !== "Pizza ready") return fail('With a stocked pantry, return "Pizza ready".');
        if (full.dough !== PANTRY.dough - 1 || full.cheese !== PANTRY.cheese - 1)
          return fail("Use exactly 1 dough and 1 cheese.");
        for (const [dough, cheese] of [[0, 2], [2, 0]]) {
          const empty = cook(dough, cheese);
          if (empty.dish !== "Out of stock" || empty.dough !== dough || empty.cheese !== cheese)
            return fail('If either one is missing, return "Out of stock" and use nothing.');
        }
        return { status: "success", message: "Order cooked! 🍕", scene };
      }),
  },
];

function cAnswer() {
  return `if (pantry.dough > 0 && pantry.cheese > 0) {
  pantry.dough -= 1;
  pantry.cheese -= 1;
  return "Pizza ready";
}
return "Out of stock";`;
}
