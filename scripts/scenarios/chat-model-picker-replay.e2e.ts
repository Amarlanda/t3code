import { expect } from "e2e";

import { modelPicker, openApp, pickModel } from "./chat-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "The composer's model picker switches between replay recordings and shows each choice",
  WEB,
  async ({ t3, app, screen, browser }) => {
    await t3.project("demo");
    await openApp(t3, screen);
    await expect(modelPicker(browser)).toHaveAccessibleName("Showcase");

    for (const model of ["Plan and reads", "Write approval", "Question", "Multi turn"]) {
      await pickModel(screen, browser, model);
    }
    await app.screenshot("multi-turn-selected");
    await pickModel(screen, browser, "Showcase");
    await expect(screen.getByRole("button", "Stop generation")).toBeHidden();
  },
);
