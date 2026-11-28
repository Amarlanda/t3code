/**
 * A Vim command engine over a flat text model of the composer. Lines are joined with "\n" and
 * inline chips count as one character, so the ProseMirror adapter maps offsets both ways.
 */

export type VimMode = "insert" | "normal" | "visual" | "visual-line";

export interface VimBuffer {
  readonly text: string;
  readonly cursor: number;
  /** Visual mode's fixed end; the cursor is the moving one. */
  readonly anchor: number;
}

export type VimOp =
  | { readonly kind: "delete"; readonly from: number; readonly to: number }
  | { readonly kind: "insert"; readonly at: number; readonly text: string }
  | {
      readonly kind: "yank";
      readonly from: number;
      readonly to: number;
      readonly linewise: boolean;
    }
  | { readonly kind: "cursor"; readonly offset: number }
  | { readonly kind: "select"; readonly anchor: number; readonly head: number }
  | { readonly kind: "mode"; readonly mode: VimMode }
  | { readonly kind: "undo" }
  | { readonly kind: "redo" }
  | { readonly kind: "leave" };

export interface VimRegister {
  readonly text: string;
  readonly linewise: boolean;
}

export interface VimState {
  readonly mode: VimMode;
  readonly pending: ReadonlyArray<string>;
  readonly register: VimRegister | null;
  readonly desiredColumn: number | null;
  readonly lastFind: { readonly key: string; readonly char: string } | null;
  /** Keys of the last change, replayed by `.`, plus text typed if it entered insert mode. */
  readonly lastChange: { readonly keys: ReadonlyArray<string>; readonly typed: string } | null;
  /** Set while insert mode belongs to a change, so leaving it records `.`. */
  readonly insertSession: {
    readonly keys: ReadonlyArray<string>;
    readonly text: string;
    readonly start: number;
  } | null;
}

export const initialVimState: VimState = {
  mode: "insert",
  pending: [],
  register: null,
  desiredColumn: null,
  lastFind: null,
  lastChange: null,
  insertSession: null,
};

export interface VimResult {
  readonly state: VimState;
  readonly ops: ReadonlyArray<VimOp>;
}

const CHIP = "￼";

const isSpace = (ch: string | undefined) => ch === " " || ch === "\t" || ch === "\n";
const isWordChar = (ch: string) => /[\p{L}\p{N}_]/u.test(ch);
function charClass(ch: string | undefined, big: boolean): number {
  if (ch === undefined || isSpace(ch)) return 0;
  if (big) return 2;
  if (ch === CHIP) return 3;
  return isWordChar(ch) ? 2 : 1;
}

export function lineStart(text: string, pos: number): number {
  return text.lastIndexOf("\n", pos - 1) + 1;
}

export function lineEnd(text: string, pos: number): number {
  const end = text.indexOf("\n", pos);
  return end === -1 ? text.length : end;
}

/** The last character a normal-mode cursor may rest on in the line holding `pos`. */
function lastCharOfLine(text: string, pos: number): number {
  const start = lineStart(text, pos);
  return Math.max(start, lineEnd(text, pos) - 1);
}

export function clampNormalCursor(text: string, pos: number): number {
  const bounded = Math.max(0, Math.min(pos, text.length));
  const start = lineStart(text, bounded);
  return Math.max(start, Math.min(bounded, lastCharOfLine(text, bounded)));
}

function firstNonBlank(text: string, pos: number): number {
  let i = lineStart(text, pos);
  const end = lineEnd(text, pos);
  while (i < end && (text[i] === " " || text[i] === "\t")) i++;
  return i;
}

function lineStarts(text: string): number[] {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") starts.push(i + 1);
  return starts;
}

function lineIndex(text: string, pos: number): number {
  let count = 0;
  for (let i = 0; i < pos && i < text.length; i++) if (text[i] === "\n") count++;
  return count;
}

function nextWordStart(text: string, pos: number, big: boolean): number {
  const n = text.length;
  let i = pos;
  const cls = charClass(text[i], big);
  if (cls !== 0) while (i < n && charClass(text[i], big) === cls) i++;
  while (i < n && isSpace(text[i])) {
    // An empty line counts as a word.
    if (text[i] === "\n" && text[i + 1] === "\n") return i + 1;
    i++;
  }
  return i;
}

function wordEnd(text: string, pos: number, big: boolean): number {
  const n = text.length;
  let i = pos + 1;
  while (i < n && isSpace(text[i])) i++;
  if (i >= n) return Math.max(0, n - 1);
  const cls = charClass(text[i], big);
  while (i + 1 < n && charClass(text[i + 1], big) === cls) i++;
  return i;
}

function prevWordStart(text: string, pos: number, big: boolean): number {
  let i = pos - 1;
  while (i > 0 && isSpace(text[i])) {
    if (text[i] === "\n" && text[i - 1] === "\n") return i;
    i--;
  }
  if (i <= 0) return 0;
  const cls = charClass(text[i], big);
  while (i > 0 && charClass(text[i - 1], big) === cls) i--;
  return i;
}

function prevWordEnd(text: string, pos: number, big: boolean): number {
  let i = pos;
  const cls = charClass(text[i], big);
  if (cls !== 0) while (i > 0 && charClass(text[i], big) === cls) i--;
  while (i > 0 && isSpace(text[i])) i--;
  return Math.max(0, i);
}

function paragraphForward(text: string, pos: number): number {
  let i = lineEnd(text, pos);
  while (i < text.length && text[i + 1] === "\n") i++;
  while (i < text.length) {
    if (text[i] === "\n" && text[i + 1] === "\n") return i + 1;
    i++;
  }
  return text.length;
}

function paragraphBackward(text: string, pos: number): number {
  let i = lineStart(text, pos) - 1;
  while (i > 0 && text[i - 1] === "\n") i--;
  while (i > 0) {
    if (text[i] === "\n" && text[i - 1] === "\n") return i;
    i--;
  }
  return 0;
}

const PAIRS: Record<string, readonly [string, string]> = {
  "(": ["(", ")"],
  ")": ["(", ")"],
  b: ["(", ")"],
  "[": ["[", "]"],
  "]": ["[", "]"],
  "{": ["{", "}"],
  "}": ["{", "}"],
  B: ["{", "}"],
  "<": ["<", ">"],
  ">": ["<", ">"],
};

function matchPair(text: string, pos: number): number | null {
  const end = lineEnd(text, pos);
  let i = pos;
  while (i < end && !"()[]{}".includes(text[i] ?? "")) i++;
  const ch = text[i];
  if (ch === undefined || i >= end) return null;
  const open = "([{".includes(ch);
  const pair = PAIRS[ch];
  if (!pair) return null;
  const [o, c] = pair;
  let depth = 0;
  for (let j = i; open ? j < text.length : j >= 0; j += open ? 1 : -1) {
    if (text[j] === o) depth += open ? 1 : -1;
    else if (text[j] === c) depth += open ? -1 : 1;
    if (depth === 0) return j;
  }
  return null;
}

function enclosingPair(text: string, pos: number, o: string, c: string): [number, number] | null {
  let depth = 0;
  let start = -1;
  for (let i = pos; i >= 0; i--) {
    if (text[i] === c && i !== pos) depth++;
    else if (text[i] === o) {
      if (depth === 0) {
        start = i;
        break;
      }
      depth--;
    }
  }
  if (start === -1) return null;
  depth = 0;
  for (let i = start + 1; i < text.length; i++) {
    if (text[i] === o) depth++;
    else if (text[i] === c) {
      if (depth === 0) return [start, i];
      depth--;
    }
  }
  return null;
}

interface Range {
  readonly from: number;
  readonly to: number;
  readonly linewise: boolean;
}

interface MotionResult {
  readonly pos: number;
  readonly inclusive: boolean;
  readonly linewise: boolean;
  readonly keepColumn?: boolean;
}

type Parse<T> =
  | { readonly done: true; readonly value: T; readonly used: number }
  | "pending"
  | null;

const KEY_ALIASES: Record<string, string> = {
  ArrowLeft: "h",
  ArrowRight: "l",
  ArrowUp: "k",
  ArrowDown: "j",
  Backspace: "h",
  " ": "l",
  Home: "0",
  End: "$",
};

function parseMotion(
  tokens: ReadonlyArray<string>,
  at: number,
  text: string,
  cursor: number,
  count: number,
  explicit: boolean,
  state: VimState,
): Parse<MotionResult & { find?: { key: string; char: string } }> {
  const raw = tokens[at];
  if (raw === undefined) return "pending";
  const key = KEY_ALIASES[raw] ?? raw;
  const one = (value: MotionResult) => ({ done: true as const, value, used: 1 });
  const repeat = (step: (pos: number) => number) => {
    let pos = cursor;
    for (let i = 0; i < count; i++) pos = step(pos);
    return pos;
  };
  switch (key) {
    case "h":
      return one({
        pos: Math.max(lineStart(text, cursor), cursor - count),
        inclusive: false,
        linewise: false,
      });
    case "l":
      return one({
        pos: Math.min(lineEnd(text, cursor), cursor + count),
        inclusive: false,
        linewise: false,
      });
    case "j":
    case "k":
    case "+":
    case "-":
    case "Enter": {
      const starts = lineStarts(text);
      const current = lineIndex(text, cursor);
      const down = key === "j" || key === "+" || key === "Enter";
      const target = Math.max(0, Math.min(starts.length - 1, current + (down ? count : -count)));
      const start = starts[target] ?? 0;
      if (key !== "j" && key !== "k") {
        return one({ pos: firstNonBlank(text, start), inclusive: false, linewise: true });
      }
      const column = state.desiredColumn ?? cursor - lineStart(text, cursor);
      return one({
        pos: Math.min(start + column, lastCharOfLine(text, start)),
        inclusive: false,
        linewise: true,
        keepColumn: true,
      });
    }
    case "w":
    case "W":
      return one({
        pos: repeat((pos) => nextWordStart(text, pos, key === "W")),
        inclusive: false,
        linewise: false,
      });
    case "b":
    case "B":
      return one({
        pos: repeat((pos) => prevWordStart(text, pos, key === "B")),
        inclusive: false,
        linewise: false,
      });
    case "e":
    case "E":
      return one({
        pos: repeat((pos) => wordEnd(text, pos, key === "E")),
        inclusive: true,
        linewise: false,
      });
    case "0":
      return one({ pos: lineStart(text, cursor), inclusive: false, linewise: false });
    case "^":
      return one({ pos: firstNonBlank(text, cursor), inclusive: false, linewise: false });
    case "$": {
      let pos = cursor;
      for (let i = 1; i < count; i++) pos = Math.min(text.length, lineEnd(text, pos) + 1);
      return one({
        pos: lastCharOfLine(text, pos),
        inclusive: lineEnd(text, pos) > lineStart(text, pos),
        linewise: false,
        keepColumn: false,
      });
    }
    case "G":
    case "g": {
      if (key === "g") {
        const next = tokens[at + 1];
        if (next === undefined) return "pending";
        if (next === "e" || next === "E") {
          return {
            done: true,
            used: 2,
            value: {
              pos: repeat((pos) => prevWordEnd(text, pos, next === "E")),
              inclusive: true,
              linewise: false,
            },
          };
        }
        if (next === "_") {
          let i = lastCharOfLine(text, cursor);
          while (i > lineStart(text, cursor) && (text[i] === " " || text[i] === "\t")) i--;
          return { done: true, used: 2, value: { pos: i, inclusive: true, linewise: false } };
        }
        if (next !== "g") return null;
      }
      const starts = lineStarts(text);
      const target = explicit
        ? Math.min(starts.length - 1, count - 1)
        : key === "G"
          ? starts.length - 1
          : 0;
      return {
        done: true,
        used: key === "g" ? 2 : 1,
        value: { pos: firstNonBlank(text, starts[target] ?? 0), inclusive: false, linewise: true },
      };
    }
    case "f":
    case "F":
    case "t":
    case "T":
    case ";":
    case ",": {
      let find: { key: string; char: string };
      let used = 1;
      if (key === ";" || key === ",") {
        if (!state.lastFind) return null;
        const flip: Record<string, string> = { f: "F", F: "f", t: "T", T: "t" };
        find = {
          key: key === "," ? (flip[state.lastFind.key] ?? "f") : state.lastFind.key,
          char: state.lastFind.char,
        };
      } else {
        const char = tokens[at + 1];
        if (char === undefined) return "pending";
        if (char.length !== 1) return null;
        find = { key, char };
        used = 2;
      }
      const forward = find.key === "f" || find.key === "t";
      const till = find.key === "t" || find.key === "T";
      const start = lineStart(text, cursor);
      const end = lineEnd(text, cursor);
      let pos = cursor;
      for (let n = 0; n < count; n++) {
        // A repeated till skips the character it stopped beside.
        const step = forward ? 1 : -1;
        const repeated = till && (key === ";" || key === ",");
        let i = pos + step + (repeated ? step : 0);
        while (i >= start && i < end && text[i] !== find.char) i += step;
        if (i < start || i >= end) {
          return { done: true, used, value: { pos: cursor, inclusive: false, linewise: false } };
        }
        pos = i;
      }
      if (till) pos += forward ? -1 : 1;
      return {
        done: true,
        used,
        value: {
          pos,
          inclusive: forward,
          linewise: false,
          ...(key === ";" || key === "," ? {} : { find }),
        },
      };
    }
    case "%": {
      const pos = matchPair(text, cursor);
      return pos === null ? null : one({ pos, inclusive: true, linewise: false });
    }
    case "}":
      return one({
        pos: repeat((pos) => paragraphForward(text, pos)),
        inclusive: false,
        linewise: false,
      });
    case "{":
      return one({
        pos: repeat((pos) => paragraphBackward(text, pos)),
        inclusive: false,
        linewise: false,
      });
    default:
      return null;
  }
}

function wordObject(text: string, cursor: number, around: boolean, big: boolean): Range {
  const start = lineStart(text, cursor);
  const end = lineEnd(text, cursor);
  if (start === end) return { from: start, to: end, linewise: false };
  const cls = charClass(text[cursor], big);
  let from = cursor;
  let to = cursor + 1;
  const same = (i: number) => {
    const ch = text[i];
    return cls === 0 ? ch === " " || ch === "\t" : charClass(ch, big) === cls;
  };
  while (from > start && same(from - 1)) from--;
  while (to < end && same(to)) to++;
  if (!around) return { from, to, linewise: false };
  if (cls === 0) {
    const next = charClass(text[to], big);
    if (next !== 0) while (to < end && charClass(text[to], big) === next) to++;
    return { from, to, linewise: false };
  }
  const trailing = to;
  while (to < end && (text[to] === " " || text[to] === "\t")) to++;
  if (to === trailing)
    while (from > start && (text[from - 1] === " " || text[from - 1] === "\t")) from--;
  return { from, to, linewise: false };
}

function textObject(text: string, cursor: number, around: boolean, kind: string): Range | null {
  if (kind === "w" || kind === "W") return wordObject(text, cursor, around, kind === "W");
  if (kind === '"' || kind === "'" || kind === "`") {
    const start = lineStart(text, cursor);
    const line = text.slice(start, lineEnd(text, cursor));
    const quotes: number[] = [];
    for (let i = 0; i < line.length; i++)
      if (line[i] === kind && line[i - 1] !== "\\") quotes.push(i);
    const col = cursor - start;
    for (let i = 0; i + 1 < quotes.length; i += 2) {
      const open = quotes[i] ?? 0;
      const close = quotes[i + 1] ?? 0;
      if (col <= close && (col >= open || i === 0)) {
        return around
          ? { from: start + open, to: start + close + 1, linewise: false }
          : { from: start + open + 1, to: start + close, linewise: false };
      }
    }
    return null;
  }
  if (kind === "p") {
    const from = paragraphBackward(text, cursor + 1);
    let to = lineEnd(text, cursor);
    while (to < text.length && text[to + 1] !== "\n") to = lineEnd(text, to + 1);
    const lineFrom = text[from] === "\n" ? from + 1 : from;
    return { from: lineFrom, to: around ? Math.min(text.length, to + 1) : to, linewise: true };
  }
  const pair = PAIRS[kind];
  if (!pair) return null;
  const found = enclosingPair(text, cursor, pair[0], pair[1]);
  if (!found) return null;
  return around
    ? { from: found[0], to: found[1] + 1, linewise: false }
    : { from: found[0] + 1, to: found[1], linewise: false };
}

function parseCount(
  tokens: ReadonlyArray<string>,
  at: number,
): { count: number | null; next: number } {
  let i = at;
  let digits = "";
  while (
    i < tokens.length &&
    /^[0-9]$/.test(tokens[i] ?? "") &&
    !(digits === "" && tokens[i] === "0")
  ) {
    digits += tokens[i];
    i++;
  }
  return { count: digits ? Number(digits) : null, next: i };
}

/** Expands a range to whole lines; the trailing newline goes with it unless it is the last line. */
function linewiseRange(text: string, from: number, to: number): { from: number; to: number } {
  const start = lineStart(text, Math.min(from, to));
  const end = lineEnd(text, Math.max(from, to));
  if (end < text.length) return { from: start, to: end + 1 };
  return { from: start > 0 ? start - 1 : start, to: end };
}

interface Ctx {
  readonly buffer: VimBuffer;
  readonly state: VimState;
  readonly ops: VimOp[];
  text: string;
  cursor: number;
  next: NextState;
}

type NextState = { -readonly [K in keyof VimState]?: VimState[K] } & { anchorOverride?: number };

function applyDelete(ctx: Ctx, from: number, to: number) {
  if (to <= from) return;
  ctx.ops.push({ kind: "delete", from, to });
  ctx.text = ctx.text.slice(0, from) + ctx.text.slice(to);
}

function applyInsert(ctx: Ctx, at: number, text: string) {
  if (!text) return;
  ctx.ops.push({ kind: "insert", at, text });
  ctx.text = ctx.text.slice(0, at) + text + ctx.text.slice(at);
}

function yank(ctx: Ctx, from: number, to: number, linewise: boolean) {
  const slice = ctx.text.slice(from, to);
  const text = linewise ? normalizeLinewise(slice) : slice;
  ctx.ops.push({ kind: "yank", from, to, linewise });
  ctx.next.register = { text, linewise };
}

function normalizeLinewise(slice: string): string {
  const trimmed = slice.startsWith("\n") ? slice.slice(1) : slice;
  return trimmed.endsWith("\n") ? trimmed.slice(0, -1) : trimmed;
}

function enterInsert(ctx: Ctx, at: number, keys: ReadonlyArray<string>) {
  ctx.cursor = at;
  ctx.next.mode = "insert";
  ctx.next.insertSession = { keys, text: ctx.text, start: at };
  ctx.ops.push({ kind: "mode", mode: "insert" }, { kind: "cursor", offset: at });
}

/** Runs `op` over a range. A linewise range's `to - 1` sits on its last line. */
function operate(ctx: Ctx, op: string, range: Range, keys: ReadonlyArray<string>): void {
  const { text } = ctx;
  const span = range.linewise
    ? op === "c"
      ? {
          from: firstNonBlank(text, range.from),
          to: lineEnd(text, Math.max(range.from, range.to - 1)),
        }
      : linewiseRange(text, range.from, Math.max(range.from, range.to - 1))
    : { from: range.from, to: range.to };
  const lines = range.linewise
    ? linewiseRange(text, range.from, Math.max(range.from, range.to - 1))
    : span;
  if (op === "y") {
    yank(ctx, lines.from, lines.to, range.linewise);
    ctx.cursor = range.linewise
      ? range.from < lineStart(text, ctx.cursor)
        ? range.from
        : ctx.cursor
      : range.from;
    return;
  }
  if (op === "d" || op === "c") {
    yank(ctx, lines.from, lines.to, range.linewise);
    applyDelete(ctx, span.from, span.to);
    if (op === "c") {
      enterInsert(ctx, span.from, keys);
      return;
    }
    ctx.next.lastChange = { keys, typed: "" };
    ctx.cursor = range.linewise
      ? firstNonBlank(ctx.text, Math.min(span.from, ctx.text.length))
      : span.from;
    return;
  }
  if (op === "~" || op === "u" || op === "U" || op === "g~" || op === "gu" || op === "gU") {
    const original = text.slice(span.from, span.to);
    const changed =
      op === "u" || op === "gu"
        ? original.toLowerCase()
        : op === "U" || op === "gU"
          ? original.toUpperCase()
          : swapCase(original);
    if (changed !== original) {
      applyDelete(ctx, span.from, span.to);
      applyInsert(ctx, span.from, changed);
    }
    ctx.next.lastChange = { keys, typed: "" };
    ctx.cursor = span.from;
    return;
  }
  if (op === ">" || op === "<") {
    const startLine = lineIndex(text, span.from);
    const endLine = lineIndex(text, Math.max(span.from, span.to - 1));
    for (let line = endLine; line >= startLine; line--) {
      const start = lineStarts(ctx.text)[line] ?? 0;
      if (op === ">") {
        if (lineEnd(ctx.text, start) > start) applyInsert(ctx, start, "  ");
      } else {
        let width = 0;
        while (width < 2 && (ctx.text[start + width] === " " || ctx.text[start + width] === "\t"))
          width++;
        applyDelete(ctx, start, start + width);
      }
    }
    ctx.next.lastChange = { keys, typed: "" };
    ctx.cursor = firstNonBlank(ctx.text, lineStarts(ctx.text)[startLine] ?? 0);
  }
}

function swapCase(text: string): string {
  let out = "";
  for (const ch of text) {
    const upper = ch.toUpperCase();
    out += ch === upper ? ch.toLowerCase() : upper;
  }
  return out;
}

const OPERATORS = new Set(["d", "c", "y", ">", "<"]);
const VISUAL_OPERATORS: Record<string, string> = {
  x: "d",
  X: "d",
  D: "d",
  Y: "y",
  s: "c",
  C: "c",
  S: "c",
};

type Outcome = "done" | "pending" | "invalid";

function runNormal(ctx: Ctx, tokens: ReadonlyArray<string>): Outcome {
  const { text } = ctx;
  const cursor = ctx.cursor;
  const first = parseCount(tokens, 0);
  let at = first.next;
  const head = tokens[at];
  if (head === undefined) return "pending";
  const count = first.count ?? 1;

  // Operators, including g~ gu gU.
  let op: string | null = null;
  if (OPERATORS.has(head)) op = head;
  else if (head === "g") {
    const next = tokens[at + 1];
    if (next === undefined) return "pending";
    if (next === "~" || next === "u" || next === "U") {
      op = `g${next}`;
      at++;
    }
  }
  if (op !== null) {
    at++;
    const second = parseCount(tokens, at);
    at = second.next;
    const total = count * (second.count ?? 1);
    const motionKey = tokens[at];
    if (motionKey === undefined) return "pending";
    const doubled = op.length === 2 ? op[1] : op;
    if (motionKey === doubled) {
      const starts = lineStarts(text);
      const last = starts[Math.min(starts.length - 1, lineIndex(text, cursor) + total - 1)] ?? 0;
      operate(ctx, op, { from: lineStart(text, cursor), to: last + 1, linewise: true }, tokens);
      return "done";
    }
    if (motionKey === "i" || motionKey === "a") {
      const kind = tokens[at + 1];
      if (kind === undefined) return "pending";
      const range = textObject(text, cursor, motionKey === "a", kind);
      if (!range) return "invalid";
      operate(ctx, op, range, tokens);
      return "done";
    }
    // cw on a word changes to its end, as Vim does.
    const big = motionKey === "W";
    const atWordEnd =
      total === 1 && charClass(text[cursor + 1], big) !== charClass(text[cursor], big);
    const motionTokens =
      op === "c" && (motionKey === "w" || motionKey === "W") && !isSpace(text[cursor])
        ? [...tokens.slice(0, at), atWordEnd ? "l" : big ? "E" : "e", ...tokens.slice(at + 1)]
        : tokens;
    const explicit = first.count !== null || second.count !== null;
    const motion = parseMotion(motionTokens, at, text, cursor, total, explicit, ctx.state);
    if (motion === "pending") return "pending";
    if (motion === null) return "invalid";
    if (motion.value.find) ctx.next.lastFind = motion.value.find;
    let target = motion.value.pos;
    if (!motion.value.linewise && (motionKey === "w" || motionKey === "W") && op !== "c") {
      // dw at a line's last word stops at the line end instead of joining the next line.
      const end = lineEnd(text, cursor);
      if (target > end && lineStart(text, cursor) !== end) target = end;
    }
    const from = Math.min(cursor, target);
    const to = Math.max(cursor, target) + (motion.value.inclusive || motion.value.linewise ? 1 : 0);
    operate(ctx, op, { from, to, linewise: motion.value.linewise }, tokens);
    return "done";
  }

  const simple = (keys: ReadonlyArray<string>) =>
    runNormal(ctx, [...(first.count ? String(first.count).split("") : []), ...keys]);

  switch (head) {
    case "i":
      enterInsert(ctx, cursor, tokens);
      return "done";
    case "a":
      enterInsert(ctx, Math.min(lineEnd(text, cursor), cursor + 1), tokens);
      return "done";
    case "I":
      enterInsert(ctx, firstNonBlank(text, cursor), tokens);
      return "done";
    case "A":
      enterInsert(ctx, lineEnd(text, cursor), tokens);
      return "done";
    case "o": {
      const end = lineEnd(text, cursor);
      applyInsert(ctx, end, "\n");
      enterInsert(ctx, end + 1, tokens);
      return "done";
    }
    case "O": {
      const start = lineStart(text, cursor);
      applyInsert(ctx, start, "\n");
      enterInsert(ctx, start, tokens);
      return "done";
    }
    case "x":
    case "Delete": {
      if (lineEnd(text, cursor) === lineStart(text, cursor)) return "done";
      const to = Math.min(lineEnd(text, cursor), cursor + count);
      yank(ctx, cursor, to, false);
      applyDelete(ctx, cursor, to);
      ctx.next.lastChange = { keys: tokens, typed: "" };
      return "done";
    }
    case "X": {
      const from = Math.max(lineStart(text, cursor), cursor - count);
      if (from === cursor) return "done";
      yank(ctx, from, cursor, false);
      applyDelete(ctx, from, cursor);
      ctx.cursor = from;
      ctx.next.lastChange = { keys: tokens, typed: "" };
      return "done";
    }
    case "s":
      return simple(["c", "l"]) === "done" ? "done" : "invalid";
    case "S":
      return simple(["c", "c"]);
    case "C":
      return simple(["c", "$"]);
    case "D":
      return simple(["d", "$"]);
    case "Y":
      return simple(["y", "y"]);
    case "r": {
      const char = tokens[at + 1];
      if (char === undefined) return "pending";
      if (char.length !== 1) return "invalid";
      const to = cursor + count;
      if (to > lineEnd(text, cursor)) return "done";
      applyDelete(ctx, cursor, to);
      applyInsert(ctx, cursor, char.repeat(count));
      ctx.cursor = to - 1;
      ctx.next.lastChange = { keys: tokens, typed: "" };
      return "done";
    }
    case "~": {
      const to = Math.min(lineEnd(text, cursor), cursor + count);
      operate(ctx, "~", { from: cursor, to, linewise: false }, tokens);
      ctx.cursor = Math.min(to, lastCharOfLine(ctx.text, cursor));
      return "done";
    }
    case "J": {
      for (let n = 0; n < Math.max(1, count - 1); n++) {
        const end = lineEnd(ctx.text, ctx.cursor);
        if (end >= ctx.text.length) break;
        let next = end + 1;
        while (ctx.text[next] === " " || ctx.text[next] === "\t") next++;
        const joinSpace =
          ctx.text[next] === "\n" || next >= ctx.text.length || ctx.text[end - 1] === " "
            ? ""
            : " ";
        applyDelete(ctx, end, next);
        applyInsert(ctx, end, joinSpace);
        ctx.cursor = end;
      }
      ctx.next.lastChange = { keys: tokens, typed: "" };
      return "done";
    }
    case "p":
    case "P": {
      const register = ctx.state.register;
      if (!register) return "done";
      const body = Array.from({ length: count }, () => register.text).join(
        register.linewise ? "\n" : "",
      );
      if (register.linewise) {
        const below = head === "p";
        const at2 = below ? lineEnd(text, cursor) : lineStart(text, cursor);
        applyInsert(ctx, at2, below ? `\n${body}` : `${body}\n`);
        ctx.cursor = firstNonBlank(ctx.text, below ? at2 + 1 : at2);
      } else {
        const onChar = lineEnd(text, cursor) > lineStart(text, cursor);
        const at2 = head === "p" && onChar ? cursor + 1 : cursor;
        applyInsert(ctx, at2, body);
        ctx.cursor = at2 + body.length - 1;
      }
      ctx.next.lastChange = { keys: tokens, typed: "" };
      return "done";
    }
    case "u":
      for (let n = 0; n < count; n++) ctx.ops.push({ kind: "undo" });
      ctx.cursor = -1;
      return "done";
    case "<C-r>":
      for (let n = 0; n < count; n++) ctx.ops.push({ kind: "redo" });
      ctx.cursor = -1;
      return "done";
    case "v":
    case "V":
      ctx.next.mode = head === "v" ? "visual" : "visual-line";
      ctx.ops.push({ kind: "mode", mode: ctx.next.mode });
      ctx.next.anchorOverride = cursor;
      return "done";
    default: {
      const motion = parseMotion(tokens, at, text, cursor, count, first.count !== null, ctx.state);
      if (motion === "pending") return "pending";
      if (motion === null) return "invalid";
      if (motion.value.find) ctx.next.lastFind = motion.value.find;
      ctx.cursor = motion.value.pos;
      ctx.next.desiredColumn = motion.value.keepColumn
        ? (ctx.state.desiredColumn ?? cursor - lineStart(text, cursor))
        : head === "$"
          ? Number.MAX_SAFE_INTEGER
          : null;
      return "done";
    }
  }
}

function runVisual(ctx: Ctx, tokens: ReadonlyArray<string>, anchor: number): Outcome {
  const { text } = ctx;
  const linewise = ctx.state.mode === "visual-line";
  const first = parseCount(tokens, 0);
  const at = first.next;
  const head = tokens[at];
  if (head === undefined) return "pending";
  const count = first.count ?? 1;
  const from = Math.min(anchor, ctx.cursor);
  const to = Math.max(anchor, ctx.cursor) + 1;
  const range: Range = { from, to: Math.min(to, text.length), linewise };
  const exit = () => {
    ctx.next.mode = "normal";
    ctx.ops.push({ kind: "mode", mode: "normal" });
  };
  switch (head) {
    case "Escape":
    case "<C-[>":
      exit();
      return "done";
    case "v":
    case "V": {
      const target = head === "v" ? "visual" : "visual-line";
      if (ctx.state.mode === target) exit();
      else {
        ctx.next.mode = target;
        ctx.ops.push({ kind: "mode", mode: target });
      }
      return "done";
    }
    case "o":
      ctx.next.anchorOverride = ctx.cursor;
      ctx.cursor = anchor;
      return "done";
    case "d":
    case "x":
    case "X":
    case "D":
    case "y":
    case "Y":
    case "c":
    case "s":
    case "C":
    case "S":
    case "~":
    case "u":
    case "U":
    case ">":
    case "<": {
      const op = VISUAL_OPERATORS[head] ?? head;
      const lineOp = linewise || "XDYCS".includes(head);
      exit();
      operate(ctx, op, lineOp ? { from, to, linewise: true } : range, [op, "l"]);
      // A visual change repeats over the same width from the cursor.
      if (ctx.next.lastChange) ctx.next.lastChange = { ...ctx.next.lastChange, keys: [] };
      return "done";
    }
    case "p":
    case "P": {
      const register = ctx.state.register;
      exit();
      if (!register) return "done";
      const span = linewise ? linewiseRange(text, from, to - 1) : range;
      applyDelete(ctx, span.from, span.to);
      const atEnd = span.to >= text.length && span.from > 0 && linewise;
      const body = register.linewise && !linewise ? `\n${register.text}\n` : register.text;
      applyInsert(
        ctx,
        span.from,
        linewise ? (atEnd ? `\n${register.text}` : `${register.text}\n`) : body,
      );
      ctx.cursor = linewise && atEnd ? span.from + 1 : span.from;
      return "done";
    }
    case "J": {
      exit();
      const lines = Math.max(2, lineIndex(text, to - 1) - lineIndex(text, from) + 1);
      ctx.cursor = from;
      return runNormal(ctx, [...String(lines).split(""), "J"]);
    }
    case "i":
    case "a": {
      const kind = tokens[at + 1];
      if (kind === undefined) return "pending";
      const object = textObject(text, ctx.cursor, head === "a", kind);
      if (!object) return "invalid";
      ctx.next.anchorOverride = object.from;
      ctx.cursor = Math.max(object.from, object.to - 1);
      return "done";
    }
    default: {
      const motion = parseMotion(
        tokens,
        at,
        text,
        ctx.cursor,
        count,
        first.count !== null,
        ctx.state,
      );
      if (motion === "pending") return "pending";
      if (motion === null) return "invalid";
      if (motion.value.find) ctx.next.lastFind = motion.value.find;
      ctx.cursor = Math.min(motion.value.pos, Math.max(0, text.length - 1));
      return "done";
    }
  }
}

/** Handles one key in a non-insert mode, or Escape in insert mode. */
export function vimKey(state: VimState, buffer: VimBuffer, key: string): VimResult {
  if (state.mode === "insert") {
    if (key !== "Escape" && key !== "<C-[>") return { state, ops: [] };
    return leaveInsert(state, buffer);
  }
  if (
    state.pending.length === 0 &&
    (key === "Escape" || key === "<C-[>") &&
    state.mode === "normal"
  ) {
    return { state, ops: [{ kind: "leave" }] };
  }
  if (key === "Escape" && state.pending.length > 0 && state.mode === "normal") {
    return { state: { ...state, pending: [] }, ops: [] };
  }
  if (key === "." && state.mode === "normal" && state.pending.length === 0) {
    return repeatLastChange(state, buffer);
  }
  const tokens = [...state.pending, key];
  const next: NextState = {};
  const ctx: Ctx = { buffer, state, ops: [], text: buffer.text, cursor: buffer.cursor, next };
  const outcome =
    state.mode === "normal" ? runNormal(ctx, tokens) : runVisual(ctx, tokens, buffer.anchor);
  if (outcome === "pending") return { state: { ...state, pending: tokens }, ops: [] };
  if (outcome === "invalid") return { state: { ...state, pending: [] }, ops: [] };
  const { anchorOverride, ...rest } = next;
  const nextState: VimState = {
    ...state,
    ...rest,
    pending: [],
    desiredColumn: "desiredColumn" in rest ? (rest.desiredColumn ?? null) : null,
  };
  const ops = [...ctx.ops];
  if (ctx.cursor === -1) return { state: nextState, ops };
  if (nextState.mode === "visual" || nextState.mode === "visual-line") {
    const anchor = anchorOverride ?? (state.mode === "normal" ? buffer.cursor : buffer.anchor);
    ops.push({ kind: "select", anchor, head: ctx.cursor });
  } else if (nextState.mode === "normal") {
    ops.push({ kind: "cursor", offset: clampNormalCursor(ctx.text, ctx.cursor) });
  }
  return { state: nextState, ops };
}

function leaveInsert(state: VimState, buffer: VimBuffer): VimResult {
  const session = state.insertSession;
  let lastChange = state.lastChange;
  if (session) {
    const before = session.text;
    const after = buffer.text;
    const typedLength = after.length - before.length;
    const typed =
      typedLength >= 0 && buffer.cursor - session.start === typedLength
        ? after.slice(session.start, buffer.cursor)
        : "";
    lastChange = { keys: session.keys, typed };
  }
  const cursor = Math.max(lineStart(buffer.text, buffer.cursor), buffer.cursor - 1);
  return {
    state: { ...state, mode: "normal", pending: [], insertSession: null, lastChange },
    ops: [
      { kind: "mode", mode: "normal" },
      { kind: "cursor", offset: clampNormalCursor(buffer.text, cursor) },
    ],
  };
}

function repeatLastChange(state: VimState, buffer: VimBuffer): VimResult {
  const change = state.lastChange;
  if (!change || change.keys.length === 0) return { state, ops: [] };
  let current: VimState = { ...state, pending: [] };
  let text = buffer.text;
  let cursor = buffer.cursor;
  const ops: VimOp[] = [];
  for (const key of change.keys) {
    const result = vimKey(current, { text, cursor, anchor: cursor }, key);
    current = result.state;
    for (const op of result.ops) {
      ops.push(op);
      if (op.kind === "delete") text = text.slice(0, op.from) + text.slice(op.to);
      else if (op.kind === "insert") text = text.slice(0, op.at) + op.text + text.slice(op.at);
      else if (op.kind === "cursor") cursor = op.offset;
    }
  }
  if (current.mode === "insert") {
    if (change.typed) {
      ops.push({ kind: "insert", at: cursor, text: change.typed });
      text = text.slice(0, cursor) + change.typed + text.slice(cursor);
      cursor += change.typed.length;
    }
    const left = leaveInsert({ ...current, insertSession: null }, { text, cursor, anchor: cursor });
    current = left.state;
    ops.push(...left.ops);
  }
  return { state: { ...current, lastChange: change }, ops };
}
