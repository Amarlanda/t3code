import { expect } from "e2e";

import { openComposer, vimStatus } from "./composer-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "Insert mode types Vim keys as text, and Enter sends from both normal and insert mode",
  WEB,
  async ({ t3, app, screen, browser }) => {
    const editor = await openComposer(t3, screen);

    // Keys that are Vim commands in normal mode are plain text in insert mode.
    await browser.keyboard.type("Give me a short tour dd x u");
    await expect(editor).toHaveValue("Give me a short tour dd x u");
    await expect(editor).toHaveAttribute("data-vim-mode", "insert");

    await browser.keyboard.press("Escape");
    await expect(vimStatus(screen, "normal")).toBeVisible();
    await app.screenshot("normal-before-send");
    await browser.keyboard.press("Enter");

    await expect(screen.getByText("Give me a short tour dd x u").first()).toBeVisible();
    await expect(screen.getByText("This turn is a replay.", { exact: false })).toBeVisible();
    await expect(screen.getByRole("button", "Stop generation")).toBeHidden();
    await expect(screen.getByTestId("composer-editor")).toHaveValue("");
    await app.screenshot("sent-from-normal");

    const prompt = screen.getByTestId("composer-editor");
    await prompt.tap();
    await expect(prompt).toHaveAttribute("data-vim-mode", "insert");
    await browser.keyboard.type("A follow-up from insert mode");
    await browser.keyboard.press("Enter");
    await expect(screen.getByText("A follow-up from insert mode").first()).toBeVisible();
    await expect(prompt).toHaveValue("");
    await expect(screen.getByText("This turn is a replay.", { exact: false })).toHaveCount(2);
    await app.screenshot("sent-from-insert");
  },
);
