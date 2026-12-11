import { expect } from "e2e";

import { composer, openWithThreads } from "./keys-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "Ctrl+K opens the command palette, finds a thread, and Escape returns to the prompt",
  WEB,
  async ({ t3, app, screen, browser }) => {
    await openWithThreads(t3, screen, browser);

    await browser.keyboard.press("Control+k");
    const palette = screen.getByRole("dialog");
    await expect(palette).toBeVisible();
    await browser.keyboard.type("Alpha");
    await expect(palette.getByText("Alpha thread").first()).toBeVisible();
    await app.screenshot("palette-search");

    await browser.keyboard.press("Escape");
    await expect(palette).toBeHidden();
    await expect(composer(screen)).toBeFocused();
  },
);
