import { expect } from "e2e";

import { composer, expectMode, openThread, openWithThreads } from "./keys-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "Ctrl+T opens a focused terminal and hides it back to the prompt",
  WEB,
  async ({ t3, app, screen, browser }) => {
    await openWithThreads(t3, screen, browser);
    await openThread(browser, "Beta thread");
    await composer(screen).tap();

    const terminal = screen.getByText("Terminal", { exact: true });
    await expect(terminal).toBeHidden();
    await browser.keyboard.press("Control+t");
    await expect(terminal).toBeVisible();
    await expectMode(browser, "TERMINAL");
    await app.screenshot("terminal-open");

    await browser.keyboard.press("Control+t");
    await expect(terminal).toBeHidden();
    await expectMode(browser, "INSERT");
    await expect(composer(screen)).toBeFocused();
    await app.screenshot("terminal-hidden");
  },
);
