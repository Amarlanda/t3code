import { expect } from "e2e";

import {
  composerOutlineColor,
  openComposer,
  shortcutHelperMode,
  vimStatus,
} from "./composer-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "The prompt switches between Vim insert, normal and visual mode with its outline and badge",
  WEB,
  async ({ t3, app, screen, browser }) => {
    const editor = await openComposer(t3, screen);

    await browser.keyboard.type("hello world");
    await expect(vimStatus(screen, "insert")).toHaveText("IN");
    await expect(shortcutHelperMode(screen, "INSERT")).toBeVisible();
    expect(await composerOutlineColor(browser)).toBe("info");
    await app.screenshot("insert-mode");

    await browser.keyboard.press("Escape");
    await expect(editor).toHaveAttribute("data-vim-mode", "normal");
    await expect(vimStatus(screen, "normal")).toHaveText("NM");
    await expect(shortcutHelperMode(screen, "PROMPT NORMAL")).toBeVisible();
    await expect(editor).toBeFocused();
    expect(await composerOutlineColor(browser)).toBe("warning");
    await app.screenshot("normal-mode");

    await browser.keyboard.press("v");
    await expect(editor).toHaveAttribute("data-vim-mode", "visual");
    await expect(vimStatus(screen, "visual")).toHaveText("VI");
    await expect(shortcutHelperMode(screen, "PROMPT VISUAL")).toBeVisible();
    expect(await composerOutlineColor(browser)).toBe("warning");
    await app.screenshot("visual-mode");

    await browser.keyboard.press("Escape");
    await expect(editor).toHaveAttribute("data-vim-mode", "normal");
    await browser.keyboard.press("V");
    await expect(editor).toHaveAttribute("data-vim-mode", "visual-line");
    await expect(vimStatus(screen, "visual")).toHaveText("VI");
    await browser.keyboard.press("Escape");
    await expect(vimStatus(screen, "normal")).toBeVisible();

    // Each way back into insert mode: i, a, I, A, o, O.
    for (const key of ["i", "a", "I", "A", "o", "O"]) {
      await browser.keyboard.press(key);
      await expect(editor).toHaveAttribute("data-vim-mode", "insert");
      await expect(vimStatus(screen, "insert")).toBeVisible();
      await browser.keyboard.press("Escape");
      await expect(editor).toHaveAttribute("data-vim-mode", "normal");
    }
    expect(await composerOutlineColor(browser)).toBe("warning");

    // A second Escape leaves the prompt; focusing it again starts in insert mode.
    await browser.keyboard.press("Escape");
    await expect(editor).not.toBeFocused();
    await expect(shortcutHelperMode(screen, "NORMAL")).toBeVisible();
    expect(await composerOutlineColor(browser)).toBe("none");
    await app.screenshot("left-prompt");

    await editor.tap();
    await expect(editor).toBeFocused();
    await expect(editor).toHaveAttribute("data-vim-mode", "insert");
    await expect(vimStatus(screen, "insert")).toBeVisible();
    expect(await composerOutlineColor(browser)).toBe("info");
  },
);
