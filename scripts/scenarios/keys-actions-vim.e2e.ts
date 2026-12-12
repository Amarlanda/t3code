import { expect } from "e2e";

import { composer, expectMode, leavePrompt, openThread, openWithThreads } from "./keys-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "l from NORMAL opens the thread details on its actions, h comes back, Tab reaches the prompt",
  WEB,
  async ({ t3, app, screen, browser }) => {
    await openWithThreads(t3, screen, browser);
    await openThread(browser, "Beta thread");
    await composer(screen).tap();
    await expectMode(browser, "INSERT");
    await leavePrompt(browser);

    await browser.keyboard.press("l");
    await expectMode(browser, "ACTIONS");
    const details = screen.getByRole("region", "Thread details");
    await expect(details).toBeVisible();
    await app.screenshot("actions");

    await browser.keyboard.press("h");
    await expectMode(browser, "NORMAL");
    // The timeline's scroller stands in for the Conversation region, so arrow keys scroll it.
    await expect(
      browser.locator('[data-workspace-area="conversation"] [data-workspace-focus-default]'),
    ).toBeFocused();

    // In NORMAL mode Tab moves to the next workspace area: the message input.
    await browser.keyboard.press("Tab");
    await expectMode(browser, "INSERT");
    await expect(composer(screen)).toBeFocused();
    await app.screenshot("tab-to-composer");
  },
);
