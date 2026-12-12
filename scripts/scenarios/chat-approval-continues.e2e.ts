import { expect } from "e2e";

import { openApp, pickModel, send, waitForTurnEnd } from "./chat-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "Approving a replayed command lets the turn run it and finish",
  WEB,
  async ({ t3, app, screen, browser }) => {
    await t3.project("demo");
    await openApp(t3, screen);
    await pickModel(screen, browser, "Write approval");
    // New threads run with full access, which approves every request without asking.
    await screen.getByRole("button", "Permissions: Full access").first().tap();
    await screen.getByRole("menuitemradio", "Supervised").tap();
    await expect(screen.getByRole("button", "Permissions: Supervised").first()).toBeVisible();

    await send(screen, "Write the probe file");
    // A pending approval shows as one card named for what it asks.
    const waiting = screen.getByRole("group", "Command approval");
    await expect(waiting).toBeVisible();
    await expect(screen.getByText("Created the requested probe file.")).toBeHidden();
    await app.screenshot("awaiting-approval");

    await screen.getByRole("button", "Approve").tap();
    await expect(screen.getByText("Created the requested probe file.")).toBeVisible();
    await waitForTurnEnd(screen);
    await expect(waiting).toBeHidden();
    await app.screenshot("approved");
  },
);
