import { expect } from "e2e";

import { openApp, pickModel, send, waitForTurnEnd } from "./chat-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "A follow-up message in the same thread plays the next turn below the first",
  WEB,
  async ({ t3, app, screen, browser }) => {
    await t3.project("demo");
    await openApp(t3, screen);
    await pickModel(screen, browser, "Multi turn");

    await send(screen, "Start the first step");
    await expect(screen.getByText("first fixture turn complete")).toBeVisible();
    await waitForTurnEnd(screen);
    await app.screenshot("first-turn");

    await send(screen, "Now the second step");
    await expect(screen.getByText("second fixture turn complete")).toBeVisible();
    await waitForTurnEnd(screen);
    await expect(screen.getByText("Start the first step").first()).toBeVisible();
    await expect(screen.getByText("first fixture turn complete")).toBeVisible();
    await expect(screen.getByText("Now the second step").first()).toBeVisible();
    await app.screenshot("follow-up");
  },
);
