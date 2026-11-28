import { describe, expect, it } from "vite-plus/test";

import { initialVimState, vimKey, type VimState } from "./composerVim";

/** Applies keys as the adapter would; `|` marks the cursor in input and output. */
function run(input: string, keys: ReadonlyArray<string>, start: Partial<VimState> = {}) {
  let text = input.replace("|", "");
  let cursor = input.indexOf("|");
  let anchor = cursor;
  let state: VimState = { ...initialVimState, mode: "normal", ...start };
  const undo: Array<{ text: string; cursor: number }> = [];
  const redo: Array<{ text: string; cursor: number }> = [];
  for (const key of keys) {
    if (state.mode === "insert" && key !== "Escape") {
      text = text.slice(0, cursor) + key + text.slice(cursor);
      cursor += key.length;
      continue;
    }
    const result = vimKey(state, { text, cursor, anchor }, key);
    state = result.state;
    if (result.ops.some((op) => op.kind === "delete" || op.kind === "insert")) {
      undo.push({ text, cursor });
      redo.length = 0;
    }
    for (const op of result.ops) {
      if (op.kind === "delete") text = text.slice(0, op.from) + text.slice(op.to);
      else if (op.kind === "insert") text = text.slice(0, op.at) + op.text + text.slice(op.at);
      else if (op.kind === "cursor") cursor = op.offset;
      else if (op.kind === "select") {
        anchor = op.anchor;
        cursor = op.head;
      } else if (op.kind === "undo") {
        const previous = undo.pop();
        if (previous) {
          redo.push({ text, cursor });
          ({ text, cursor } = previous);
        }
      } else if (op.kind === "redo") {
        const next = redo.pop();
        if (next) {
          undo.push({ text, cursor });
          ({ text, cursor } = next);
        }
      }
    }
    if (state.mode === "normal") anchor = cursor;
  }
  return { result: `${text.slice(0, cursor)}|${text.slice(cursor)}`, state };
}

const keys = (sequence: string) => sequence.split("");

describe("vimKey", () => {
  it.each([
    // motions
    ["hello |world", "b", "|hello world"],
    ["|hello world foo", "2w", "hello world |foo"],
    ["|hello world", "e", "hell|o world"],
    ["ab|cdef", "$", "abcde|f"],
    ["  ab|cd", "^", "  |abcd"],
    ["  ab|cd", "0", "|  abcd"],
    ["|a(b)c", "fc", "a(b)|c"],
    ["|a(b)c", "tc", "a(b|)c"],
    ["|one\ntwo\nthree", "G", "one\ntwo\n|three"],
    ["one\ntwo\nth|ree", "gg", "|one\ntwo\nthree"],
    ["one\ntwo\nthree", "2G", "one\n|two\nthree"],
    ["abc|def\nxy\nlonger", "jj", "abcdef\nxy\nlon|ger"],
    ["|f(a, b)", "%", "f(a, b|)"],
    // operators
    ["one\n|two\nthree", "dd", "one\n|three"],
    ["one\ntwo\n|three", "dd", "one\n|two"],
    ["|one\ntwo\nthree", "2dd", "|three"],
    ["|one\ntwo\nthree", "dj", "|three"],
    ["|hello world", "dw", "|world"],
    ["hello |world\nnext", "dw", "hello| \nnext"],
    ["hello |world", "d$", "hello| "],
    ['say "hi |there" ok', 'di"', 'say "|" ok'],
    ["fn(a, |b)", "ci(x", "fn(x|)"],
    ["foo b|ar baz", "ciwqux", "foo qux| baz"],
    ["foo b|ar baz", "daw", "foo |baz"],
    ["|abc", "x", "|bc"],
    ["|abcdef", "3x", "|def"],
    ["ab|c", "D", "a|b"],
    ["|hello world", "cwbye", "bye| world"],
    ["|abc", "rx", "|xbc"],
    ["|aBc", "~", "A|Bc"],
    ["|one\ntwo", "J", "one| two"],
    ["|x", "Ay", "xy|"],
    ["a|b", "onew", "ab\nnew|"],
    ["a|b", "Onew", "new|\nab"],
    // registers
    ["|one\ntwo", "yyp", "one\n|one\ntwo"],
    ["|one\ntwo", "ddp", "two\n|one"],
    ["|ab", "xp", "b|a"],
    ["|one two", "yiwP", "on|eone two"],
    // undo, redo, repeat
    ["|abc", "xu", "|abc"],
    ["|abcd", "x.", "|cd"],
    ["|a b c", "cwx\u001b", "|x b c"],
    // visual
    ["|abcdef", "vld", "|cdef"],
    ["|one\ntwo\nthree", "Vjd", "|three"],
    ["|hello world", "veyP", "hell|ohello world"],
  ])("%j + %j → %j", (input, sequence, expected) => {
    const tokens = sequence.split("").map((key) => (key === "\u001b" ? "Escape" : key));
    expect(run(input, tokens).result).toBe(expected);
  });

  it("repeats a change with its typed text", () => {
    const tokens = [...keys("ciwnew"), "Escape", "w", "."];
    expect(run("|old old", tokens).result).toBe("new ne|w");
  });

  it("redoes what undo took back", () => {
    expect(run("|abc", ["x", "u", "<C-r>"]).result).toBe("|bc");
  });

  it("leaves insert mode one character left, and leaves the composer from normal mode", () => {
    const insert = run("ab|", ["Escape"], { mode: "insert" });
    expect(insert.result).toBe("a|b");
    expect(insert.state.mode).toBe("normal");
    expect(vimKey(insert.state, { text: "ab", cursor: 1, anchor: 1 }, "Escape").ops).toEqual([
      { kind: "leave" },
    ]);
  });
});
