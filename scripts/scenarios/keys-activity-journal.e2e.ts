import { expect } from "e2e";

import { leavePrompt, openWithThreads, readUiActivity } from "./keys-helpers.ts";
import { test, WEB } from "./t3.ts";

const labelOf = (event: Record<string, unknown>) =>
  (event.target as { label?: string } | undefined)?.label;

test(
  "Key presses and clicks reach the server's UI activity journal",
  WEB,
  async ({ t3, app, screen, browser }) => {
    await openWithThreads(t3, screen, browser);
    // The scenario server outlives one test, so only this test's events count. Events carry
    // the page's clock.
    const since = await browser.evaluate<number>("Date.now()");
    await leavePrompt(browser);
    await screen.getByRole("button", "Keyboard shortcuts").tap();
    await app.screenshot("acted");

    await expect
      .poll(async () => {
        const events = (await readUiActivity()).filter((event) => Number(event.t) >= since);
        return {
          escapeInPrompt: events.some(
            (event) =>
              event.type === "key" &&
              event.key === "Escape" &&
              labelOf(event) === "Message New thread",
          ),
          clickOnShortcuts: events.some(
            (event) => event.type === "click" && labelOf(event) === "Keyboard shortcuts",
          ),
        };
      })
      .toEqual({ escapeInPrompt: true, clickOnShortcuts: true });
  },
);
