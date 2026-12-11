import { expect } from "e2e";

import { composer, expectCurrentThread, openThread, openWithThreads } from "./keys-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "Ctrl+Shift+] and Ctrl+Shift+[ step through threads, Ctrl+N starts a new one",
  WEB,
  async ({ t3, app, screen, browser }) => {
    await openWithThreads(t3, screen, browser);
    await openThread(browser, "Beta thread");

    await browser.keyboard.press("Control+Shift+BracketRight");
    await expectCurrentThread(browser, "Alpha thread");
    await app.screenshot("next");

    await browser.keyboard.press("Control+Shift+BracketLeft");
    await expectCurrentThread(browser, "Beta thread");
    await browser.keyboard.press("Control+Shift+BracketLeft");
    await expectCurrentThread(browser, "Gamma thread");
    await app.screenshot("previous");

    await browser.keyboard.press("Control+n");
    await expect(browser).toHaveURL(/\/draft\//);
    await expect(composer(screen)).toBeFocused();
    await app.screenshot("new-thread");
  },
);
