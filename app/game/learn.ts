// The "Learn this snippet" lessons: theory first, then every solution with the reason it works.
// Each solution is real code for this game's checker (see fill() below).
import type { Lang } from "./interpreter";
import type { Step } from "./levels";

export type Solution = { name: string; code: string; why: string };
export type Lesson = { what: string; problem: string; how: string; solutions: Solution[] };

/** Puts a solution body into the starter's empty line, giving a complete function. */
export function fill(starter: string, body: string, lang: Lang): string {
  const rows = starter.split("\n");
  let at = rows.length - 1;
  while (at > 0 && !["", "return"].includes(rows[at].trim())) at--;
  const indent = lang === "python" ? "    " : "  ";
  rows.splice(at, 1, ...body.split("\n").map((r) => indent + r));
  return rows.join("\n");
}

export const LANGUAGE_NOTES: Record<Lang, string> = {
  javascript:
    "JavaScript: a function starts with the word function, followed by its name and parameters. Curly braces { } hold its body. const or let creates a variable, a dot reads or changes a field of an object, and semicolons are usual but optional.",
  python:
    "Python: a function starts with def and ends its first line with a colon. The indented lines under it are its body, so the spaces matter. A variable is created by assigning to it, a dot reads or changes a field, and there are no semicolons.",
  java:
    "Java: every value has a type, written before its name (String dish). The word before the function name is what it gives back, and void means nothing. static means it can be called without creating an object first. Each statement ends with a semicolon, and objects are shared with the function, so changing a field is seen outside.",
  cpp:
    "C++: every value has a type, written before its name (string dish). The word before the function name is what it gives back, and void means nothing. The & in a parameter such as Request& req means the function works on the original object rather than a copy. Each statement ends with a semicolon.",
  csharp:
    "C#: every value has a type, written before its name (string dish). The word before the function name is what it gives back, and void means nothing. Function names usually start with a capital letter. Each statement ends with a semicolon, and class objects are shared, so changing a field is seen outside.",
};

type Kit = {
  end: string; // ";" or nothing
  text: (name: string, value: string) => string; // create a text variable
  num: (name: string, value: string) => string; // create a number variable
};

const kit = (lang: Lang): Kit => {
  if (lang === "python") return { end: "", text: (n, v) => `${n} = ${v}`, num: (n, v) => `${n} = ${v}` };
  if (lang === "javascript") return { end: ";", text: (n, v) => `const ${n} = ${v};`, num: (n, v) => `const ${n} = ${v};` };
  const string = lang === "java" ? "String" : "string";
  return { end: ";", text: (n, v) => `${string} ${n} = ${v};`, num: (n, v) => `int ${n} = ${v};` };
};

const rows = (k: Kit, ...lines: string[]) => lines.map((l) => l + k.end).join("\n");

const interpolation: Partial<Record<Lang, [name: string, code: string]>> = {
  javascript: ["Template literal", "return `Item: ${item}`;"],
  python: ["f-string", 'return f"Item: {item}"'],
  csharp: ["Interpolated string", 'return $"Item: {item}";'],
};

export function lesson(step: Step, lang: Lang): Lesson {
  const k = kit(lang);
  const py = lang === "python";

  switch (step) {
    case "menu": {
      const fancy = interpolation[lang];
      return {
        what: "A function that turns one food name into one line of the menu. This is frontend work: preparing data so a person can read it.",
        problem: 'The menu must show "Item: Pizza", "Item: Burger" and "Item: Pasta". Writing three fixed lines would break as soon as the food changes.',
        how: 'Take the item that is passed in, put "Item: " in front of it, and return the new text. The game calls your function once for each food.',
        solutions: [
          { name: "Join two texts", code: `return "Item: " + item${k.end}`, why: "Between two texts, + glues them together in order, so the label comes first and the food after it." },
          ...(fancy ? [{ name: fancy[0], code: fancy[1], why: "The part in braces is replaced by the value of item inside the text, which is easy to read." }] : []),
          {
            name: "Build it in a variable",
            code: rows(k, k.text("line", '"Item: "'), "line += item", "return line"),
            why: "Start with the label, add the food onto the end with +=, then return the finished line. Handy when a line has many parts.",
          },
        ],
      };
    }
    case "order":
      return {
        what: "Building a request: the message a frontend (the waiter) sends to ask a server for something. It says what kind of action (the method) and what is wanted (the item).",
        problem: "The kitchen cannot read minds. The request must say that this is a new order (POST) and that it is for a pizza.",
        how: "Fill the two fields of the req object: method and item. Capital letters matter, because text is compared exactly.",
        solutions: [
          { name: "Method, then item", code: rows(k, 'req.method = "POST"', 'req.item = "Pizza"'), why: "Each line stores one value in one field of the request." },
          { name: "Item, then method", code: rows(k, 'req.item = "Pizza"', 'req.method = "POST"'), why: "The two fields do not depend on each other, so either order builds the same request." },
          { name: "Name the dish first", code: rows(k, k.text("dish", '"Pizza"'), 'req.method = "POST"', "req.item = dish"), why: "The variable dish holds the text, and the field gets a copy of it. A clear name explains what the value is." },
        ],
      };
    case "slip":
      return {
        what: "Passing data from one part of a program to another. The waiter's slip holds the order, and the chef needs their own copy.",
        problem: "The chef must get whatever is on the slip. Typing \"Pizza\" yourself would give the wrong dish when someone orders pasta.",
        how: "Read slip.item and store it in chef.order. The value moves from right to left across the = sign.",
        solutions: [
          { name: "Copy it directly", code: rows(k, "chef.order = slip.item"), why: "The right side is read first, then stored in the field on the left." },
          { name: "Through a variable", code: rows(k, k.text("dish", "slip.item"), "chef.order = dish"), why: "Same result in two steps: read the slip, then hand the value to the chef." },
        ],
      };
    case "check": {
      const ifElse = py
        ? 'if kitchen.ready > 0:\n    return "Serve it"\nelse:\n    return "Make it"'
        : 'if (kitchen.ready > 0) {\n  return "Serve it";\n} else {\n  return "Make it";\n}';
      const early = py
        ? 'if kitchen.ready > 0:\n    return "Serve it"\nreturn "Make it"'
        : 'if (kitchen.ready > 0) {\n  return "Serve it";\n}\nreturn "Make it";';
      const short = py ? 'return "Serve it" if kitchen.ready > 0 else "Make it"' : 'return kitchen.ready > 0 ? "Serve it" : "Make it";';
      const flipped = py
        ? 'if kitchen.ready == 0:\n    return "Make it"\nelse:\n    return "Serve it"'
        : 'if (kitchen.ready == 0) {\n  return "Make it";\n} else {\n  return "Serve it";\n}';
      return {
        what: "A decision. An if / else lets a program do one thing when a condition is true and another when it is false. This is backend logic.",
        problem: "If a pizza is already waiting, it should be served. If there is none, a new one has to be made.",
        how: "Test how many pizzas are ready, and return a different answer for each case. The game tries it with 0 and with 2.",
        solutions: [
          { name: "if / else", code: ifElse, why: "Exactly one of the two branches runs, so every case gets an answer." },
          { name: "Return early, no else", code: early, why: "return leaves the function at once, so the last line only runs when the condition was false." },
          { name: py ? "One-line condition" : "Ternary operator", code: short, why: "Picks one of two values from a condition. Good for short either-or choices." },
          { name: "Ask the opposite question", code: flipped, why: "Checking for zero first and swapping the answers means the same thing, because the count is never below zero." },
        ],
      };
    }
    case "hand":
      return {
        what: "Moving a value: the receiver gets it, and the giver no longer has it. Programs do this when ownership of something changes.",
        problem: "One pizza must go from the chef to the waiter. If the chef still has it afterwards, it looks like there are two.",
        how: 'Copy chef.pizza to waiter.tray first, then empty chef.pizza by setting it to "". The order matters: empty it first and there is nothing left to copy.',
        solutions: [
          { name: "Copy, then clear", code: rows(k, "waiter.tray = chef.pizza", 'chef.pizza = ""'), why: "The tray gets the pizza while the chef still has it, and only then is the chef's side emptied." },
          { name: "Hold it in between", code: rows(k, k.text("dish", "chef.pizza"), 'chef.pizza = ""', "waiter.tray = dish"), why: "The variable keeps the pizza safe, so the chef can be cleared before the tray is filled." },
        ],
      };
    case "response":
      return {
        what: "Sending a response: the server's answer to a request. It carries a status code (200 means OK) and a body with the thing that was asked for.",
        problem: "The waiter needs to know the order succeeded and needs the food that goes to the table.",
        how: "Set res.status to the number 200, and res.body to whatever is on the tray. Use the tray variable, not the word \"Pizza\".",
        solutions: [
          { name: "Status, then body", code: rows(k, "res.status = 200", "res.body = tray"), why: "200 is a number, so it has no quotes. The body takes the value the function was given." },
          { name: "Body, then status", code: rows(k, "res.body = tray", "res.status = 200"), why: "The fields are independent, and the response is read only after both are set." },
          { name: "Name the status code", code: rows(k, k.num("ok", "200"), "res.status = ok", "res.body = tray"), why: "A named value says what the number means." },
        ],
      };
    case "rating":
      return {
        what: "Saving data. A backend stores things such as ratings so they are still there later, usually in a database. Here the review object stands in for it.",
        problem: "Her rating can be 3, 4 or 5 stars. Whatever she gives must be saved.",
        how: "Store the stars value in review.stars. Writing a fixed number would save the wrong rating.",
        solutions: [
          { name: "Save it directly", code: rows(k, "review.stars = stars"), why: "The field takes the value passed in, whatever it is." },
          { name: "Through a variable", code: rows(k, k.num("given", "stars"), "review.stars = given"), why: "The same value is stored after being named. This is useful if you want to check or change it first." },
        ],
      };
  }
}
