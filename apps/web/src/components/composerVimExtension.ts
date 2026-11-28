import { Extension } from "@tiptap/core";
import { closeHistory, redo, undo } from "@tiptap/pm/history";
import type { Node as PmNode } from "@tiptap/pm/model";
import {
  type EditorState,
  Plugin,
  PluginKey,
  TextSelection,
  type Transaction,
} from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";

import {
  clampNormalCursor,
  initialVimState,
  lineEnd,
  lineStart,
  vimKey,
  type VimMode,
  type VimOp,
  type VimState,
} from "./composerVim";

const CHIP = "￼";

export const COMPOSER_VIM_MODE_EVENT = "t3:composer-vim-mode";

interface FlatModel {
  readonly text: string;
  /** ProseMirror position before each character, plus one for the end. */
  readonly posAt: ReadonlyArray<number>;
}

/** Textblocks become lines; hard breaks are newlines and inline chips one character. */
function flatten(doc: PmNode): FlatModel {
  let text = "";
  const posAt: number[] = [];
  let previousEnd: number | null = null;
  const separate = () => {
    if (previousEnd === null) return;
    text += "\n";
    posAt.push(previousEnd);
  };
  doc.descendants((node, pos) => {
    if (node.isTextblock) {
      separate();
      node.forEach((child, offset) => {
        const at = pos + 1 + offset;
        if (child.isText) {
          const value = child.text ?? "";
          for (let i = 0; i < value.length; i++) posAt.push(at + i);
          text += value;
        } else {
          posAt.push(at);
          text += child.type.name === "hardBreak" ? "\n" : CHIP;
        }
      });
      previousEnd = pos + 1 + node.content.size;
      return false;
    }
    if (node.isBlock && node.isLeaf) {
      separate();
      posAt.push(pos);
      text += CHIP;
      previousEnd = pos + node.nodeSize;
      return false;
    }
    return true;
  });
  posAt.push(previousEnd ?? 0);
  return { text, posAt };
}

function offsetOf(model: FlatModel, pos: number): number {
  let low = 0;
  let high = model.posAt.length - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if ((model.posAt[mid] ?? 0) <= pos) low = mid;
    else high = mid - 1;
  }
  return low;
}

const posOf = (model: FlatModel, offset: number) =>
  model.posAt[Math.max(0, Math.min(offset, model.posAt.length - 1))] ?? 0;

interface VimPluginState {
  readonly vim: VimState;
  /** Chips the last yank held, in order, so a put restores them rather than a placeholder. */
  readonly chips: ReadonlyArray<PmNode>;
  /** Visual mode's ends as flat offsets; the selection alone loses them on empty lines. */
  readonly visual: { readonly anchor: number; readonly head: number } | null;
}

const composerVimKey = new PluginKey<VimPluginState>("composer-vim");

function composerVimMode(view: EditorView): VimMode {
  return composerVimKey.getState(view.state)?.vim.mode ?? "insert";
}

function setVimState(tr: Transaction, next: Partial<VimPluginState>) {
  return tr.setMeta(composerVimKey, next);
}

function insertFlatText(tr: Transaction, pos: number, text: string, chips: PmNode[]) {
  let at = pos;
  let run = "";
  const flush = () => {
    if (!run) return;
    tr.insertText(run, at);
    at += run.length;
    run = "";
  };
  for (const ch of text) {
    if (ch === "\n" && tr.doc.resolve(at).parent.type.spec.code !== true) {
      flush();
      tr.split(at);
      // The split closes one block and opens the next.
      at += 2;
    } else if (ch === CHIP) {
      flush();
      const chip = chips.shift();
      if (chip) {
        tr.insert(at, chip);
        at += chip.nodeSize;
      }
    } else run += ch;
  }
  flush();
}

function collectChips(doc: PmNode, from: number, to: number): PmNode[] {
  const chips: PmNode[] = [];
  doc.nodesBetween(from, to, (node, pos) => {
    if (pos < from) return true;
    if (node.isInline && node.isAtom && !node.isText && node.type.name !== "hardBreak") {
      chips.push(node);
    }
    return true;
  });
  return chips;
}

/** Applies engine ops in order; undo and redo dispatch through history on their own. */
function applyOps(view: EditorView, vim: VimState, ops: ReadonlyArray<VimOp>): void {
  let tr = view.state.tr;
  let changed = false;
  let chips = [...(composerVimKey.getState(view.state)?.chips ?? [])];
  let yankedChips: PmNode[] | null = null;
  let visual: VimPluginState["visual"] = null;
  const flush = () => {
    if (tr.docChanged || tr.selectionSet || tr.getMeta(composerVimKey)) view.dispatch(tr);
    tr = view.state.tr;
  };
  for (const op of ops) {
    const model = flatten(tr.doc);
    switch (op.kind) {
      case "delete":
        if (!changed) closeHistory(tr);
        changed = true;
        tr.delete(posOf(model, op.from), posOf(model, op.to));
        break;
      case "insert":
        if (!changed) closeHistory(tr);
        changed = true;
        insertFlatText(tr, posOf(model, op.at), op.text, chips);
        break;
      case "yank":
        yankedChips = collectChips(tr.doc, posOf(model, op.from), posOf(model, op.to));
        chips = [...yankedChips];
        break;
      case "cursor":
        tr.setSelection(TextSelection.create(tr.doc, posOf(model, op.offset)));
        break;
      case "select": {
        visual = { anchor: op.anchor, head: op.head };
        const linewise = vim.mode === "visual-line";
        const low = Math.min(op.anchor, op.head);
        const high = Math.max(op.anchor, op.head);
        const from = linewise ? lineStart(model.text, low) : low;
        const to = linewise ? lineEnd(model.text, high) : Math.min(model.text.length, high + 1);
        const forward = op.head >= op.anchor;
        tr.setSelection(
          TextSelection.create(
            tr.doc,
            posOf(model, forward ? from : to),
            posOf(model, forward ? to : from),
          ),
        );
        break;
      }
      case "undo":
      case "redo":
        flush();
        (op.kind === "undo" ? undo : redo)(view.state, view.dispatch);
        tr = view.state.tr;
        break;
      case "leave":
        view.dom.blur();
        break;
      case "mode":
        break;
    }
  }
  setVimState(tr, {
    vim,
    visual: vim.mode.startsWith("visual") ? visual : null,
    ...(yankedChips ? { chips: yankedChips } : {}),
  });
  if (vim.mode === "normal") {
    const model = flatten(tr.doc);
    const head = offsetOf(model, tr.selection.head);
    const clamped = clampNormalCursor(model.text, head);
    if (clamped !== head || !tr.selection.empty) {
      tr.setSelection(TextSelection.create(tr.doc, posOf(model, clamped)));
    }
  }
  view.dispatch(tr.scrollIntoView());
}

const NAMED_KEYS = new Set([
  "Escape",
  "Enter",
  "Backspace",
  "Delete",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
]);

function keyName(event: KeyboardEvent): string | null {
  if (event.ctrlKey && !event.metaKey && !event.altKey) {
    if (event.key === "r") return "<C-r>";
    if (event.key === "[") return "<C-[>";
    return null;
  }
  if (event.metaKey || event.altKey) return null;
  if (event.key.length === 1 || NAMED_KEYS.has(event.key)) return event.key;
  return null;
}

export interface ComposerVimCallbacks {
  /** A composer menu or suggestion claims Escape before Vim does. */
  readonly claimEscape: (event: KeyboardEvent) => boolean;
  /** Enter in normal mode sends as it does in insert mode; it never inserts text. */
  readonly submit: (event: KeyboardEvent) => boolean;
}

/**
 * Runs before the composer's own key handling. Insert mode passes every key through except
 * Escape; normal and visual mode consume what they handle and swallow other printable keys.
 */
export function handleComposerVimKeyDown(
  view: EditorView,
  event: KeyboardEvent,
  callbacks: ComposerVimCallbacks,
): boolean {
  const plugin = composerVimKey.getState(view.state);
  if (!plugin || event.isComposing || event.keyCode === 229) return false;
  const key = keyName(event);
  const { vim } = plugin;
  const consume = () => {
    event.preventDefault();
    event.stopPropagation();
    return true;
  };
  if (vim.mode === "insert") {
    if (key !== "Escape" && key !== "<C-[>") return false;
    if (callbacks.claimEscape(event)) return consume();
  } else if (key === null) {
    // Modifier shortcuts belong to the app; non-printing keys like Tab stay native.
    return false;
  } else if (key === "Enter" && vim.pending.length === 0 && !vim.mode.startsWith("visual")) {
    callbacks.submit(event);
    return consume();
  }
  if (key === null) return false;
  const model = flatten(view.state.doc);
  const cursor = offsetOf(model, view.state.selection.head);
  const buffer =
    vim.mode.startsWith("visual") && plugin.visual
      ? { text: model.text, cursor: plugin.visual.head, anchor: plugin.visual.anchor }
      : { text: model.text, cursor, anchor: cursor };
  const result = vimKey(vim, buffer, key);
  if (result.ops.length > 0 || result.state !== vim) applyOps(view, result.state, result.ops);
  return consume();
}

function cursorDecorations(state: EditorState) {
  const plugin = composerVimKey.getState(state);
  if (!plugin || plugin.vim.mode !== "normal" || !state.selection.empty) return null;
  const { $head } = state.selection;
  const next = $head.nodeAfter;
  if ($head.parent.isTextblock && next && next.type.name !== "hardBreak") {
    const size = next.isText ? 1 : next.nodeSize;
    return DecorationSet.create(state.doc, [
      Decoration.inline($head.pos, $head.pos + size, { class: "composer-vim-cursor" }),
    ]);
  }
  return DecorationSet.create(state.doc, [
    Decoration.widget(
      $head.pos,
      () => {
        const span = document.createElement("span");
        span.className = "composer-vim-cursor composer-vim-cursor-empty";
        return span;
      },
      { side: 1, key: "vim-cursor" },
    ),
  ]);
}

export const ComposerVimExtension = Extension.create({
  name: "composer-vim",
  addProseMirrorPlugins() {
    return [
      new Plugin<VimPluginState>({
        key: composerVimKey,
        state: {
          init: () => ({ vim: initialVimState, chips: [], visual: null }),
          apply: (tr, value) => {
            const next = tr.getMeta(composerVimKey) as Partial<VimPluginState> | undefined;
            return next ? { ...value, ...next } : value;
          },
        },
        props: {
          attributes: (state) => ({
            "data-vim-mode": composerVimKey.getState(state)?.vim.mode ?? "insert",
          }),
          decorations: (state) => cursorDecorations(state),
          handleDOMEvents: {
            // Every way into the prompt (click, `i` from the app, focus restore) starts typing.
            focus: (view) => {
              const plugin = composerVimKey.getState(view.state);
              if (plugin && plugin.vim.mode !== "insert") {
                view.dispatch(
                  setVimState(view.state.tr, {
                    vim: { ...plugin.vim, mode: "insert", pending: [], insertSession: null },
                    visual: null,
                  }),
                );
              }
              return false;
            },
          },
        },
        view: (view) => {
          let mode = composerVimMode(view);
          return {
            update: (current) => {
              const next = composerVimMode(current);
              if (next === mode) return;
              mode = next;
              current.dom.dispatchEvent(
                new CustomEvent(COMPOSER_VIM_MODE_EVENT, { bubbles: true, detail: { mode } }),
              );
            },
          };
        },
      }),
    ];
  },
});
