import { expect } from "e2e";

import { openApp, pickModel, send, waitForTurnEnd } from "./chat-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "Answering a replayed agent question lets the turn finish",
  WEB,
  async ({ t3, app, screen, browser }) => {
    await t3.project("demo");
    await openApp(t3, screen);
    await pickModel(screen, browser, "Question");

    await send(screen, "Ask me something");
    await expect(
      screen
        .getByText("Should this fixture prefer strict schemas or UI flexibility?", { exact: false })
        .first(),
    ).toBeVisible();
    await app.screenshot("question");

    await screen.getByText("Strict schemas (Recommended)", { exact: false }).first().tap();
    await app.screenshot("answered");
    await expect(screen.getByText("plan questions fixture complete")).toBeVisible();
    await waitForTurnEnd(screen);
  },
);
