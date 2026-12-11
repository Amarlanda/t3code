import { expect } from "e2e";

import { openComposer, promptLines } from "./composer-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "Vim motions, operators, undo, redo and repeat edit the prompt text",
  WEB,
  async ({ t3, app, screen, browser }) => {
    const editor = await openComposer(t3, screen);
    const keys = async (sequence: string) => {
      for (const key of sequence) await browser.keyboard.press(key);
    };

    await browser.keyboard.type("alpha beta gamma");
    await browser.keyboard.press("Escape");
    await expect(editor).toHaveAttribute("data-vim-mode", "normal");

    await keys("0dw");
    await expect(editor).toHaveValue("beta gamma");
    await keys("x");
    await expect(editor).toHaveValue("eta gamma");
    await keys("u");
    await expect(editor).toHaveValue("beta gamma");
    await browser.keyboard.press("Control+r");
    await expect(editor).toHaveValue("eta gamma");
    await keys("u");
    await expect(editor).toHaveValue("beta gamma");

    await keys("$x");
    await expect(editor).toHaveValue("beta gamm");
    await keys("0wx");
    await expect(editor).toHaveValue("beta amm");
    await keys("bx");
    await expect(editor).toHaveValue("eta amm");
    await keys("llx");
    await expect(editor).toHaveValue("et amm");
    await keys("hx");
    await expect(editor).toHaveValue("e amm");
    await app.screenshot("after-motions");

    // `o` opens a line below in insert mode, where keys are plain text again.
    await keys("o");
    await expect(editor).toHaveAttribute("data-vim-mode", "insert");
    await browser.keyboard.type("old line dd x");
    await browser.keyboard.press("Escape");
    await expect(editor).toHaveValue("e amm\n\nold line dd x");
    // The value reads paragraphs with a blank line between them; `o` added exactly one.
    expect(await promptLines(browser)).toEqual(["e amm", "old line dd x"]);

    await keys("kdd");
    await expect(editor).toHaveValue("old line dd x");
    await keys("u");
    await expect(editor).toHaveValue("e amm\n\nold line dd x");
    await keys("G$D");
    await expect(editor).toHaveValue("e amm\n\nold line dd ");
    await app.screenshot("after-line-edits");

    // A change with typed text, then `.` repeats it on the next word.
    await keys("0ciw");
    await expect(editor).toHaveAttribute("data-vim-mode", "insert");
    await browser.keyboard.type("new");
    await browser.keyboard.press("Escape");
    await expect(editor).toHaveValue("e amm\n\nnew line dd ");
    await keys("w.");
    await expect(editor).toHaveValue("e amm\n\nnew new dd ");

    // Visual mode: select a word and delete it.
    await keys("0ved");
    await expect(editor).toHaveAttribute("data-vim-mode", "normal");
    await expect(editor).toHaveValue("e amm\n\n new dd ");
    await keys("ggdd");
    await expect(editor).toHaveValue(" new dd ");
    await app.screenshot("after-change-repeat-visual");
  },
);
