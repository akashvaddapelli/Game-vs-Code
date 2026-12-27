// A small, safe interpreter for the basics of JavaScript, Python, Java, C++ and C#.
// It never uses eval: player code is parsed into a tree and walked with a step
// limit, so an endless loop ends with a message instead of freezing the page.
// It is not a compiler: types are not checked and only the basics are supported.

export type Lang = "javascript" | "python" | "java" | "cpp" | "csharp";

export type Value = string | number | boolean | null | Obj;
export type Obj = { [field: string]: Value };

export class CodeError extends Error {
  constructor(message: string, public line?: number) {
    super(message);
  }
}

type Token = {
  kind: "name" | "num" | "str" | "tpl" | "op" | "newline" | "indent" | "dedent" | "eof";
  text: string;
  line: number;
  nl: boolean; // true when a line break comes before this token
};

type Expr =
  | { t: "lit"; value: Value }
  | { t: "tpl"; parts: (string | Expr)[] }
  | { t: "name"; name: string; line: number }
  | { t: "member"; obj: Expr; prop: string; line: number }
  | { t: "call"; callee: Expr; args: Expr[]; line: number }
  | { t: "unary"; op: string; arg: Expr }
  | { t: "binary"; op: string; left: Expr; right: Expr; line: number }
  | { t: "ternary"; test: Expr; yes: Expr; no: Expr };

type Stmt =
  | { t: "expr"; expr: Expr; line?: number }
  | { t: "assign"; target: Expr; op: string; value: Expr; declare: boolean; line: number }
  | { t: "if"; test: Expr; then: Stmt[]; other: Stmt[]; line?: number }
  | { t: "loop"; init: Stmt[]; test: Expr | null; update: Stmt[]; body: Stmt[]; line: number }
  | { t: "return"; value: Expr | null; line?: number }
  | { t: "jump"; kind: "break" | "continue"; line?: number }
  | { t: "block"; body: Stmt[]; line?: number };

type Func = { params: string[]; body: Stmt[] };
export type Program = { lang: Lang; funcs: Map<string, Func> };

const OPERATORS = [
  "===", "!==", "**=", "//=", "&&", "||", "==", "!=", "<=", ">=", "+=", "-=", "*=", "/=",
  "++", "--", "::", "->", "=>", "//", "**",
  "+", "-", "*", "/", "%", "<", ">", "=", "!", "(", ")", "{", "}", "[", "]",
  ",", ";", ".", ":", "?", "&",
];

const ESCAPES: Record<string, string> = { n: "\n", t: "\t", r: "\r" };

function tokenize(src: string, lang: Lang): Token[] {
  // Phone keyboards like to insert curly quotes; treat them as plain ones.
  src = src.replace(/\r/g, "").replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  const py = lang === "python";
  const out: Token[] = [];
  const indents = [0];
  let i = 0;
  let line = 1;
  let depth = 0;
  let nl = false;
  let lineStart = true;

  const push = (kind: Token["kind"], text: string) => {
    out.push({ kind, text, line, nl });
    nl = false;
  };

  while (i < src.length) {
    if (py && lineStart && depth === 0) {
      let width = 0;
      while (src[i] === " " || src[i] === "\t") width += src[i++] === "\t" ? 4 : 1;
      if (i >= src.length) break;
      if (src[i] === "\n" || src[i] === "#") {
        while (i < src.length && src[i] !== "\n") i++;
        i++;
        line++;
        continue;
      }
      if (width > indents[indents.length - 1]) {
        indents.push(width);
        push("indent", "");
      }
      while (width < indents[indents.length - 1]) {
        indents.pop();
        push("dedent", "");
      }
      if (width !== indents[indents.length - 1])
        throw new CodeError("The indentation does not line up.", line);
      lineStart = false;
    }

    const c = src[i];
    if (c === "\n") {
      if (py && depth === 0) {
        push("newline", "");
        lineStart = true;
      }
      nl = true;
      line++;
      i++;
      continue;
    }
    if (c === " " || c === "\t") {
      i++;
      continue;
    }
    // Comments, and C/C++/C# lines such as #include.
    if ((py && c === "#") || (!py && (src.startsWith("//", i) || c === "#"))) {
      while (i < src.length && src[i] !== "\n") i++;
      continue;
    }
    if (!py && src.startsWith("/*", i)) {
      const end = src.indexOf("*/", i + 2);
      if (end < 0) throw new CodeError("A /* comment is never closed.", line);
      line += src.slice(i, end).split("\n").length - 1;
      i = end + 2;
      continue;
    }

    // Strings, including f"..", $".." and `..`
    const prefixed =
      (py && (c === "f" || c === "F") && (src[i + 1] === '"' || src[i + 1] === "'")) ||
      (lang === "csharp" && c === "$" && src[i + 1] === '"');
    if (prefixed || c === '"' || c === "'" || (lang === "javascript" && c === "`")) {
      if (prefixed) i++;
      const quote = src[i++];
      const template = prefixed || quote === "`";
      let text = "";
      while (i < src.length && src[i] !== quote) {
        if (src[i] === "\n" && quote !== "`") break;
        if (src[i] === "\\") {
          const next = src[i + 1] ?? "";
          // Templates keep their escapes until the parts are split.
          text += template ? "\\" + next : ESCAPES[next] ?? next;
          i += 2;
        } else text += src[i++];
      }
      if (src[i] !== quote) throw new CodeError("A string is missing its closing quote.", line);
      i++;
      push(template ? "tpl" : "str", text);
      continue;
    }

    if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < src.length && /\w/.test(src[j])) j++;
      push("name", src.slice(i, j));
      i = j;
      continue;
    }
    if (/\d/.test(c)) {
      let j = i;
      while (j < src.length && /[\d.]/.test(src[j])) j++;
      push("num", src.slice(i, j));
      i = j;
      continue;
    }
    const op = OPERATORS.find((o) => src.startsWith(o, i) && !(py && o === "&&"));
    if (!op) throw new CodeError(`Unexpected character "${c}".`, line);
    if (op === "(" || op === "[" || op === "{") depth++;
    if (op === ")" || op === "]" || op === "}") depth--;
    push("op", op);
    i += op.length;
  }

  if (py) {
    push("newline", "");
    while (indents.length > 1) {
      indents.pop();
      push("dedent", "");
    }
  }
  push("eof", "");
  return out;
}

const MODIFIERS = new Set(["public", "private", "protected", "static", "final", "export"]);

class Parser {
  private pos = 0;
  private py: boolean;
  constructor(private tokens: Token[], private lang: Lang) {
    this.py = lang === "python";
  }

  private get tok() {
    return this.tokens[this.pos];
  }
  private peek(n = 1) {
    return this.tokens[Math.min(this.pos + n, this.tokens.length - 1)];
  }
  private is(text: string) {
    return (this.tok.kind === "op" || this.tok.kind === "name") && this.tok.text === text;
  }
  private eat(text: string) {
    if (!this.is(text)) return false;
    this.pos++;
    return true;
  }
  private fail(message: string): never {
    const prev = this.tokens[this.pos - 1];
    const line = prev && this.tok.nl ? prev.line : this.tok.line;
    throw new CodeError(message, line);
  }
  private need(text: string) {
    if (!this.eat(text)) this.fail(`Expected "${text}".`);
  }
  private name(): string {
    if (this.tok.kind !== "name") this.fail("Expected a name here.");
    return this.tokens[this.pos++].text;
  }

  program(): Program {
    const funcs = new Map<string, Func>();
    while (this.tok.kind !== "eof") {
      if (this.tok.kind === "newline" || this.eat(";")) {
        if (this.tok.kind === "newline") this.pos++;
        continue;
      }
      const [name, func] = this.func();
      funcs.set(name, func);
    }
    return { lang: this.lang, funcs };
  }

  private func(): [string, Func] {
    if (this.py) {
      this.need("def");
      const name = this.name();
      const params = this.params();
      if (this.eat("->")) this.expr();
      return [name, { params, body: this.suite() }];
    }
    // Everything before "name(" is modifiers and the return type.
    let name = "";
    while (!this.is("(")) {
      if (this.tok.kind === "eof") this.fail("Put your code inside a function.");
      if (this.is("=") || this.is("{") || this.is(";")) this.fail("Put your code inside a function.");
      const t = this.tokens[this.pos++];
      if (t.kind === "name") name = t.text;
    }
    if (!name) this.fail("This function needs a name.");
    const params = this.params();
    if (!this.is("{")) this.fail(`Expected "{" after the function name.`);
    return [name, { params, body: this.block() }];
  }

  // Keeps only parameter names; type words before them are skipped.
  private params(): string[] {
    this.need("(");
    const params: string[] = [];
    let last = "";
    let hint = false;
    let angle = 0;
    while (!(angle === 0 && this.is(")"))) {
      const t = this.tokens[this.pos++];
      if (t.kind === "eof") this.fail(`Expected ")".`);
      if (t.text === "<") angle++;
      else if (t.text === ">") angle--;
      else if (angle === 0 && t.text === ",") {
        params.push(last);
        last = "";
        hint = false;
      } else if (this.py && t.text === ":") hint = true;
      else if (t.kind === "name" && !hint) last = t.text;
    }
    this.need(")");
    if (last) params.push(last);
    return params;
  }

  private suite(): Stmt[] {
    this.need(":");
    if (this.tok.kind !== "newline") return this.simpleLine();
    this.pos++;
    if ((this.tok.kind as Token["kind"]) !== "indent") this.fail("Indent the line after the colon.");
    this.pos++;
    const body: Stmt[] = [];
    while (!["dedent", "eof"].includes(this.tok.kind)) body.push(this.statement());
    if ((this.tok.kind as Token["kind"]) === "dedent") this.pos++;
    return body;
  }

  private simpleLine(): Stmt[] {
    const body = [this.simple()];
    while (this.eat(";") && this.tok.kind !== "newline") body.push(this.simple());
    if (this.tok.kind === "newline") this.pos++;
    else if (this.tok.kind !== "eof") this.fail("Unexpected text at the end of this line.");
    return body;
  }

  private block(): Stmt[] {
    this.need("{");
    const body: Stmt[] = [];
    while (!this.is("}")) {
      if (this.tok.kind === "eof") this.fail(`A "}" is missing.`);
      body.push(this.statement());
    }
    this.pos++;
    return body;
  }

  private body(): Stmt[] {
    return this.is("{") ? this.block() : [this.statement()];
  }

  private condition(): Expr {
    if (this.py) return this.expr();
    this.need("(");
    const e = this.expr();
    this.need(")");
    return e;
  }

  private ifStatement(): Stmt {
    const line = this.tokens[this.pos - 1].line; // the "if" or "elif" just read
    const test = this.condition();
    const then = this.py ? this.suite() : this.body();
    let other: Stmt[] = [];
    if (this.py && this.eat("elif")) other = [this.ifStatement()];
    else if (this.eat("else")) other = this.py ? this.suite() : this.body();
    return { t: "if", test, then, other, line };
  }

  private statement(): Stmt {
    const line = this.tok.line;
    if (!this.py && this.is("{")) return { t: "block", body: this.block() };
    if (!this.py && this.eat(";")) return { t: "block", body: [] };
    if (this.eat("if")) return this.ifStatement();
    if (this.eat("while")) {
      const test = this.condition();
      const body = this.py ? this.suite() : this.body();
      return { t: "loop", init: [], test, update: [], body, line };
    }
    if (this.eat("for")) return this.forStatement(line);
    if (this.py) return this.simpleLineOne();
    const stmt = this.simple();
    this.end();
    return stmt;
  }

  private simpleLineOne(): Stmt {
    const body = this.simpleLine();
    return body.length === 1 ? body[0] : { t: "block", body };
  }

  private forStatement(line: number): Stmt {
    if (this.py) {
      const name = this.name();
      this.need("in");
      this.need("range");
      this.need("(");
      const first = this.expr();
      const second = this.eat(",") ? this.expr() : null;
      this.need(")");
      const target: Expr = { t: "name", name, line };
      const start: Expr = second ? first : { t: "lit", value: 0 };
      // A hidden counter keeps range() correct even if the body changes the variable.
      const counter: Expr = { t: "name", name: `#${line}`, line };
      return {
        t: "loop",
        line,
        init: [{ t: "assign", target: counter, op: "=", value: start, declare: true, line }],
        test: { t: "binary", op: "<", left: counter, right: second ?? first, line },
        update: [{ t: "assign", target: counter, op: "+=", value: { t: "lit", value: 1 }, declare: false, line }],
        body: [{ t: "assign", target, op: "=", value: counter, declare: true, line }, ...this.suite()],
      };
    }
    this.need("(");
    const init = this.is(";") ? [] : [this.simple()];
    this.need(";");
    const test = this.is(";") ? null : this.expr();
    this.need(";");
    const update = this.is(")") ? [] : [this.simple()];
    this.need(")");
    return { t: "loop", init, test, update, body: this.body(), line };
  }

  private end() {
    if (this.eat(";")) return;
    if (this.tok.kind === "eof") this.fail(`A "}" is missing.`);
    // Only JavaScript lets a line break stand in for ";".
    if (this.lang === "javascript" && (this.tok.nl || this.is("}"))) return;
    this.fail(this.lang === "javascript" ? "Unexpected text on this line." : 'Missing ";" at the end of the line.');
  }

  // True when the tokens ahead look like "Type name", e.g. String line = ...
  private startsDeclaration(): boolean {
    if (this.py || this.tok.kind !== "name" || this.is("return")) return false;
    let i = 1;
    if (this.peek(i).text === "::") i += 2;
    while (["*", "&", "[", "]"].includes(this.peek(i).text)) i++;
    const next = this.peek(i);
    return next.kind === "name" && !next.nl;
  }

  private simple(): Stmt {
    const line = this.tok.line;
    if (this.eat("return")) {
      const bare =
        this.is(";") || this.is("}") || this.tok.kind === "newline" || this.tok.kind === "eof" ||
        (this.lang === "javascript" && this.tok.nl);
      return { t: "return", value: bare ? null : this.expr(), line };
    }
    if (this.eat("break")) return { t: "jump", kind: "break" };
    if (this.eat("continue")) return { t: "jump", kind: "continue" };
    if (this.py && this.eat("pass")) return { t: "block", body: [] };

    let declare = this.py;
    while (!this.py && MODIFIERS.has(this.tok.text)) this.pos++;
    if (this.startsDeclaration()) {
      declare = true;
      while (!["=", ";", ")", ",", ""].includes(this.peek().text)) this.pos++;
    }

    const target = this.expr();
    const op = this.tok.text;
    if (this.tok.kind === "op" && ["=", "+=", "-=", "*=", "/="].includes(op)) {
      this.pos++;
      if (target.t !== "name" && target.t !== "member") this.fail(`You cannot assign to that. Did you mean "=="?`);
      return { t: "assign", target, op, value: this.expr(), declare, line };
    }
    if (this.eat("++") || this.eat("--")) {
      const step = this.tokens[this.pos - 1].text[0] + "=";
      return { t: "assign", target, op: step, value: { t: "lit", value: 1 }, declare: false, line };
    }
    if (declare && !this.py)
      return { t: "assign", target, op: "=", value: { t: "lit", value: null }, declare, line };
    return { t: "expr", expr: target, line };
  }

  expr(): Expr {
    const value = this.binary(0);
    if (!this.py && this.eat("?")) {
      const yes = this.expr();
      this.need(":");
      return { t: "ternary", test: value, yes, no: this.expr() };
    }
    if (this.py && this.eat("if")) {
      const test = this.binary(0);
      this.need("else");
      return { t: "ternary", test, yes: value, no: this.expr() };
    }
    return value;
  }

  private binary(level: number): Expr {
    const table = this.py
      ? [["or"], ["and"], ["==", "!=", "<", ">", "<=", ">="], ["+", "-"], ["*", "/", "//", "%"]]
      : [["||"], ["&&"], ["===", "!==", "==", "!="], ["<", ">", "<=", ">="], ["+", "-"], ["*", "/", "%"]];
    if (level === table.length) return this.unary();
    let left = this.binary(level + 1);
    while ((this.tok.kind === "op" || this.tok.kind === "name") && table[level].includes(this.tok.text)) {
      const { text, line } = this.tokens[this.pos++];
      const op = text === "or" ? "||" : text === "and" ? "&&" : text;
      left = { t: "binary", op, left, right: this.binary(level + 1), line };
    }
    return left;
  }

  private unary(): Expr {
    if (this.py ? this.eat("not") : this.eat("!")) return { t: "unary", op: "!", arg: this.unary() };
    if (this.eat("-")) return { t: "unary", op: "-", arg: this.unary() };
    return this.postfix();
  }

  private postfix(): Expr {
    let e = this.primary();
    for (;;) {
      const line = this.tok.line;
      if (this.eat(".") || this.eat("::") || this.eat("->")) {
        e = { t: "member", obj: e, prop: this.name(), line };
      } else if (this.is("(") && !(this.lang === "javascript" && this.tok.nl)) {
        this.pos++;
        const args: Expr[] = [];
        while (!this.is(")")) {
          args.push(this.expr());
          if (!this.eat(",")) break;
        }
        this.need(")");
        e = { t: "call", callee: e, args, line };
      } else return e;
    }
  }

  private primary(): Expr {
    const t = this.tok;
    if (t.kind === "num") {
      this.pos++;
      return { t: "lit", value: Number(t.text) };
    }
    if (t.kind === "str") {
      this.pos++;
      return { t: "lit", value: t.text };
    }
    if (t.kind === "tpl") {
      this.pos++;
      return this.template(t);
    }
    if (this.eat("(")) {
      const e = this.expr();
      this.need(")");
      return e;
    }
    if (t.kind === "name") {
      this.pos++;
      const words: Record<string, Value> = this.py
        ? { True: true, False: false, None: null }
        : { true: true, false: false, null: null, nullptr: null };
      if (Object.hasOwn(words, t.text)) return { t: "lit", value: words[t.text] };
      return { t: "name", name: t.text, line: t.line };
    }
    this.fail("Something is missing here.");
  }

  private template(t: Token): Expr {
    const open = this.lang === "javascript" ? "${" : "{";
    const parts: (string | Expr)[] = [];
    let text = "";
    const s = t.text;
    for (let i = 0; i < s.length; ) {
      if (s[i] === "\\") {
        text += ESCAPES[s[i + 1]] ?? s[i + 1];
        i += 2;
      } else if (s.startsWith(open, i)) {
        const end = s.indexOf("}", i);
        if (end < 0) throw new CodeError(`A "${open}" is never closed.`, t.line);
        const inner = new Parser(tokenize(s.slice(i + open.length, end), this.lang), this.lang);
        parts.push(text, inner.expr());
        text = "";
        i = end + 1;
      } else text += s[i++];
    }
    parts.push(text);
    return { t: "tpl", parts };
  }
}

export function parse(src: string, lang: Lang): Program {
  return new Parser(tokenize(src, lang), lang).program();
}

/** What one executed line did. Used to explain a player's code step by step. */
export type Reading = { label: string; value: Value };
export type Condition = { text: string; result: boolean; filled?: string; reads: Reading[] };
export type TraceStep = {
  line: number;
  kind: "assign" | "if" | "return";
  target?: string; // assign: what is being set, e.g. req.method
  declare?: boolean;
  op?: string; // "=", "+=" ...
  before?: Value; // assign: the old value (undefined when it is new)
  value?: Value; // assign: the new value, return: the value handed back
  shape?: "literal" | "template" | "read" | "other"; // how the right-hand side is written
  reads?: Reading[]; // names and fields the line looked at, with their values right then
  cond?: Condition; // if, or a ? : on the line
  chose?: "yes" | "no"; // for a ? : choice
  hasElse?: boolean;
};

class Return {
  constructor(public value: Value) {}
}
class Jump {
  constructor(public kind: "break" | "continue") {}
}

const MAX_STEPS = 20000;
const MAX_TEXT = 2000;

function show(v: Value, lang: Lang): string {
  if (lang === "python") {
    if (v === null) return "None";
    if (typeof v === "boolean") return v ? "True" : "False";
  }
  return typeof v === "object" && v !== null ? "[object]" : String(v);
}

/** Calls one of the player's functions. Objects passed in may be changed by it. */
export function call(program: Program, name: string, args: Value[], trace?: (step: TraceStep) => void): Value {
  const { lang, funcs } = program;
  const javaLike = lang === "java";
  const typedInts = lang === "java" || lang === "cpp" || lang === "csharp";
  let steps = 0;
  let depth = 0;

  const tick = (line?: number) => {
    if (++steps > MAX_STEPS) throw new CodeError("Your code never stops. Check your loop.", line);
  };

  const invoke = (fname: string, values: Value[], line?: number): Value => {
    const f = funcs.get(fname);
    if (!f) throw new CodeError(`There is no function called "${fname}".`, line);
    if (++depth > 50) throw new CodeError("The function keeps calling itself.", line);
    const scope = new Map<string, Value>(f.params.map((p, i) => [p, values[i] ?? null]));
    try {
      run(f.body, scope);
      return null;
    } catch (e) {
      if (e instanceof Return) return e.value;
      if (e instanceof Jump) throw new CodeError(`"${e.kind}" only works inside a loop.`, line);
      throw e;
    } finally {
      depth--;
    }
  };

  const run = (body: Stmt[], scope: Map<string, Value>) => {
    for (const s of body) exec(s, scope);
  };

  const exec = (s: Stmt, scope: Map<string, Value>) => {
    tick();
    const note = trace && s.line !== undefined ? observe(s, scope) : null;
    switch (s.t) {
      case "expr":
        evaluate(s.expr, scope);
        return;
      case "block":
        run(s.body, scope);
        return;
      case "return":
        throw new Return(s.value ? evaluate(s.value, scope) : null);
      case "jump":
        throw new Jump(s.kind);
      case "if":
        run(truthy(evaluate(s.test, scope)) ? s.then : s.other, scope);
        return;
      case "loop":
        run(s.init, scope);
        for (;;) {
          tick(s.line);
          if (s.test && !truthy(evaluate(s.test, scope))) return;
          try {
            run(s.body, scope);
          } catch (e) {
            if (!(e instanceof Jump)) throw e;
            if (e.kind === "break") return;
          }
          run(s.update, scope);
        }
      case "assign": {
        let value = evaluate(s.value, scope);
        if (s.op !== "=") value = operate(s.op.slice(0, -1), evaluate(s.target, scope), value, s.line);
        if (s.target.t === "name") {
          if (!s.declare && !scope.has(s.target.name))
            throw new CodeError(`"${s.target.name}" has not been created yet.`, s.line);
          scope.set(s.target.name, value);
        } else if (s.target.t === "member") {
          const obj = evaluate(s.target.obj, scope);
          const { prop } = s.target;
          if (typeof obj !== "object" || obj === null) throw new CodeError(`Cannot set "${prop}" here.`, s.line);
          if (!Object.hasOwn(obj, prop)) throw new CodeError(`There is no field called "${prop}".`, s.line);
          obj[prop] = value;
        }
        if (note) note(scope);
      }
    }
  };

  // Describes a line just before it runs; for an assignment, the result is added afterwards.
  const observe = (s: Stmt, scope: Map<string, Value>): ((after: Map<string, Value>) => void) | null => {
    try {
      const line = s.line!;
      if (s.t === "if") {
        trace!({ line, kind: "if", cond: condition(s.test, scope), hasElse: s.other.length > 0 });
      } else if (s.t === "return" && s.value) {
        const info = describe(s.value, scope);
        trace!({ line, kind: "return", value: evaluate(s.value, scope), ...info });
      } else if (s.t === "assign") {
        const label = text(s.target);
        if (label.startsWith("#")) return null;
        const info = describe(s.value, scope);
        const before = peek(s.target, scope);
        return (after) => {
          try {
            trace!({ line, kind: "assign", target: label, declare: s.declare, op: s.op, before, value: peek(s.target, after), ...info });
          } catch {
            /* explaining must never break the game */
          }
        };
      }
    } catch {
      /* explaining must never break the game */
    }
    return null;
  };

  const peek = (target: Expr, scope: Map<string, Value>): Value | undefined => {
    try {
      return evaluate(target, scope);
    } catch {
      return undefined;
    }
  };

  const text = (e: Expr): string => {
    switch (e.t) {
      case "lit": return typeof e.value === "string" ? JSON.stringify(e.value) : String(e.value);
      case "tpl": return "text with values inside";
      case "name": return e.name;
      case "member": return `${text(e.obj)}.${e.prop}`;
      case "call": return `${text(e.callee)}(${e.args.map(text).join(", ")})`;
      case "unary": return `${e.op}${text(e.arg)}`;
      case "binary": return `${text(e.left)} ${e.op} ${text(e.right)}`;
      case "ternary": return `${text(e.test)} ? ${text(e.yes)} : ${text(e.no)}`;
    }
  };

  const reads = (e: Expr, scope: Map<string, Value>, out: Reading[]) => {
    switch (e.t) {
      case "name":
      case "member": {
        const label = text(e);
        const value = peek(e, scope);
        if (value !== undefined && !out.some((r) => r.label === label)) out.push({ label, value });
        return;
      }
      case "tpl": e.parts.forEach((p) => typeof p !== "string" && reads(p, scope, out)); return;
      case "call":
        if (e.callee.t === "member") reads(e.callee.obj, scope, out);
        e.args.forEach((a) => reads(a, scope, out));
        return;
      case "unary": reads(e.arg, scope, out); return;
      case "binary": reads(e.left, scope, out); reads(e.right, scope, out); return;
      case "ternary": reads(e.test, scope, out); reads(e.yes, scope, out); reads(e.no, scope, out); return;
      default: return;
    }
  };

  const quote = (v: Value | undefined) => (typeof v === "string" ? JSON.stringify(v) : show(v ?? null, lang));

  const condition = (e: Expr, scope: Map<string, Value>): Condition => {
    const out: Reading[] = [];
    reads(e, scope, out);
    let filled: string | undefined;
    if (e.t === "binary") {
      const l = peek(e.left, scope);
      const r = peek(e.right, scope);
      if (l !== undefined && r !== undefined) filled = `${quote(l)} ${e.op} ${quote(r)}`;
    }
    return { text: text(e), result: truthy(evaluate(e, scope)), filled, reads: out };
  };

  const describe = (e: Expr, scope: Map<string, Value>) => {
    const out: Reading[] = [];
    reads(e, scope, out);
    const shape: TraceStep["shape"] = e.t === "lit" ? "literal" : e.t === "tpl" ? "template" : e.t === "name" || e.t === "member" ? "read" : "other";
    if (e.t === "ternary") {
      const cond = condition(e.test, scope);
      return { reads: out, shape, cond, chose: cond.result ? ("yes" as const) : ("no" as const) };
    }
    return { reads: out, shape };
  };

  const truthy = (v: Value) => !!v;

  const operate = (op: string, a: Value, b: Value, line: number): Value => {
    if (op === "==" || op === "===" || op === "!=" || op === "!==") {
      if (javaLike && typeof a === "string" && typeof b === "string")
        throw new CodeError('In Java, compare text with a.equals("..."), not ==.', line);
      const same = a === b;
      return op[0] === "=" ? same : !same;
    }
    if (op === "+" && (typeof a === "string" || typeof b === "string")) {
      if (lang === "python" && typeof a !== typeof b)
        throw new CodeError("Python cannot add text and a number. Use an f-string.", line);
      const joined = show(a, lang) + show(b, lang);
      if (joined.length > MAX_TEXT) throw new CodeError("That text is getting far too long.", line);
      return joined;
    }
    if (typeof a !== typeof b || (typeof a !== "number" && typeof a !== "string"))
      throw new CodeError(`"${op}" does not work with those values.`, line);
    if (op === "<") return a < b!;
    if (op === ">") return a > b!;
    if (op === "<=") return a <= b!;
    if (op === ">=") return a >= b!;
    if (typeof a !== "number" || typeof b !== "number")
      throw new CodeError(`"${op}" needs two numbers.`, line);
    if ((op === "/" || op === "//" || op === "%") && b === 0) throw new CodeError("You cannot divide by zero.", line);
    if (op === "+") return a + b;
    if (op === "-") return a - b;
    if (op === "*") return a * b;
    if (op === "%") return a % b;
    if (op === "//") return Math.floor(a / b);
    return typedInts && Number.isInteger(a) && Number.isInteger(b) ? Math.trunc(a / b) : a / b;
  };

  const evaluate = (e: Expr, scope: Map<string, Value>): Value => {
    tick();
    switch (e.t) {
      case "lit":
        return e.value;
      case "tpl": {
        const text = e.parts.map((p) => (typeof p === "string" ? p : show(evaluate(p, scope), lang))).join("");
        if (text.length > MAX_TEXT) throw new CodeError("That text is getting far too long.");
        return text;
      }
      case "name":
        if (scope.has(e.name)) return scope.get(e.name)!;
        throw new CodeError(`"${e.name}" is not defined.`, e.line);
      case "member": {
        const obj = evaluate(e.obj, scope);
        if (typeof obj === "string" && (e.prop === "length" || e.prop === "Length")) return obj.length;
        if (typeof obj === "object" && obj !== null && Object.hasOwn(obj, e.prop)) return obj[e.prop];
        throw new CodeError(`There is no field called "${e.prop}".`, e.line);
      }
      case "unary": {
        const v = evaluate(e.arg, scope);
        if (e.op === "!") return !truthy(v);
        if (typeof v !== "number") throw new CodeError('"-" needs a number.');
        return -v;
      }
      case "ternary":
        return evaluate(truthy(evaluate(e.test, scope)) ? e.yes : e.no, scope);
      case "binary": {
        const left = evaluate(e.left, scope);
        if (e.op === "&&") return truthy(left) ? evaluate(e.right, scope) : left;
        if (e.op === "||") return truthy(left) ? left : evaluate(e.right, scope);
        return operate(e.op, left, evaluate(e.right, scope), e.line);
      }
      case "call": {
        const args = e.args.map((a) => evaluate(a, scope));
        if (e.callee.t === "name") {
          if (lang === "python" && e.callee.name === "str") return show(args[0] ?? "", lang);
          if (lang === "python" && e.callee.name === "len" && typeof args[0] === "string") return args[0].length;
          return invoke(e.callee.name, args, e.line);
        }
        if (e.callee.t === "member") {
          const obj = evaluate(e.callee.obj, scope);
          const m = e.callee.prop;
          if (typeof obj === "string") {
            if (m === "equals" || m === "Equals") return obj === args[0];
            if (m === "length" || m === "size") return obj.length;
            if (m === "upper" || m === "toUpperCase" || m === "ToUpper") return obj.toUpperCase();
            if (m === "lower" || m === "toLowerCase" || m === "ToLower") return obj.toLowerCase();
          }
          throw new CodeError(`"${m}" is not supported here.`, e.line);
        }
        throw new CodeError("That cannot be called like a function.", e.line);
      }
    }
  };

  return invoke(name, args);
}
