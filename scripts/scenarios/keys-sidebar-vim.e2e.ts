import { expect } from "e2e";

import { composer, expectMode, leavePrompt, openWithThreads, threadRow } from "./keys-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "h, j, k, l and / move between the prompt, the thread list and search",
  WEB,
  async ({ t3, app, screen, browser }) => {
    await openWithThreads(t3, screen, browser);
    await leavePrompt(browser);

    await browser.keyboard.press("h");
    await expectMode(browser, "SIDEBAR");
    await expect(threadRow(browser, "Gamma thread")).toBeFocused();
    await app.screenshot("sidebar");

    await browser.keyboard.press("j");
    await expect(threadRow(browser, "Beta thread")).toBeFocused();
    await browser.keyboard.press("j");
    await expect(threadRow(browser, "Alpha thread")).toBeFocused();
    await browser.keyboard.press("k");
    await expect(threadRow(browser, "Beta thread")).toBeFocused();
    await app.screenshot("moved-down");
    // Moving does not open the thread.
    await expect(browser).toHaveURL(/\/draft\//);

    await browser.keyboard.press("/");
    await expectMode(browser, "SEARCH");
    await expect(screen.getByRole("combobox", "Search threads")).toBeFocused();
    await app.screenshot("search");

    await browser.keyboard.press("Escape");
    await expectMode(browser, "SIDEBAR");

    await browser.keyboard.press("l");
    await expectMode(browser, "NORMAL");
    await expect(screen.getByRole("region", "Conversation")).toBeFocused();
    await expect(composer(screen)).not.toBeFocused();

    await browser.keyboard.press("i");
    await expectMode(browser, "INSERT");
    await expect(composer(screen)).toBeFocused();
  },
);
