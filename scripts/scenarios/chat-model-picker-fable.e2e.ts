import { expect } from "e2e";

import { composer, modelPicker, openSignedIn, pickModel } from "./chat-helpers.ts";
import { test, WEB } from "./t3.ts";

// The scenario home starts with Claude off so no run reaches a paid model. This test turns it on
// only to pick Fable in the composer, never sends, and turns it off again for the tests after it.
test(
  "The composer's model picker switches a new thread to Claude Fable without sending",
  WEB,
  async ({ t3, app, screen, browser }) => {
    await t3.project("demo");
    await openSignedIn(t3, app, screen, "/settings/providers");
    const enableClaude = screen.getByRole("switch", "Enable Claude");
    await enableClaude.tap();
    await expect(enableClaude).toBeChecked();
    try {
      await app.open("/");
      await expect(composer(screen)).toBeVisible();
      await expect(modelPicker(browser)).toHaveAccessibleName("Showcase");

      await pickModel(screen, browser, "Claude Fable 5.2", /Fable 5\.2/);
      await app.screenshot("fable-selected");
      await expect(screen.getByRole("button", "Stop generation")).toBeHidden();
    } finally {
      await app.open("/settings/providers");
      await screen.getByRole("switch", "Enable Claude").tap();
      await expect(screen.getByRole("switch", "Enable Claude")).toBeChecked({ checked: false });
    }
  },
);
