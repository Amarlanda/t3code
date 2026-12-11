import { expect } from "e2e";

import { openWithThreads } from "./keys-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "The sidebar's keyboard button lists shortcuts, closes, and links to all of them",
  WEB,
  async ({ t3, app, screen, browser }) => {
    await openWithThreads(t3, screen, browser);
    const button = screen.getByRole("button", "Keyboard shortcuts");

    await button.tap();
    const popover = screen.getByRole("dialog", "Keyboard shortcuts");
    await expect(popover).toBeVisible();
    for (const label of ["Toggle sidebar", "Toggle terminal", "Command palette", "New thread"])
      await expect(popover.getByText(label)).toBeVisible();
    await expect(popover).toContainText("⌘B");
    await app.screenshot("popover-open");

    await browser.keyboard.press("Escape");
    await expect(popover).toBeHidden();

    await button.tap();
    await popover.getByRole("button", "All shortcuts").tap();
    await expect(popover).toBeHidden();
    await expect(browser).toHaveURL(/\/settings\/keybindings/);
    await app.screenshot("all-shortcuts");
  },
);
