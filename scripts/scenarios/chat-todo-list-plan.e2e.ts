import { expect } from "e2e";

import { openApp, pickModel, send, waitForTurnEnd } from "./chat-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "A replayed turn with a plan records its todo steps and the reads it made",
  WEB,
  async ({ t3, app, screen, browser }) => {
    await t3.project("demo");
    await openApp(t3, screen);
    await pickModel(screen, browser, "Plan and reads");

    await send(screen, "Inspect the config files");
    await expect(screen.getByText("todo list fixture complete", { exact: false })).toBeVisible();
    await waitForTurnEnd(screen);

    await screen.getByText("Worked for", { exact: false }).first().tap();
    const finished = screen.getByText("Tasks 3/3", { exact: false }).first();
    await expect(finished).toBeVisible();
    await expect(screen.getByText("Read 2 files")).toBeVisible();
    await app.screenshot("work-log");

    await finished.tap();
    await expect(screen.getByText("Inspect package.json", { exact: false }).first()).toBeVisible();
    await expect(screen.getByText("Inspect tsconfig.json", { exact: false }).first()).toBeVisible();
    await expect(screen.getByText("Report completion", { exact: false }).first()).toBeVisible();
    await app.screenshot("todo-steps");
  },
);
