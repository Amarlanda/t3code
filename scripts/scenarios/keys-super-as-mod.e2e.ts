import { expect } from "e2e";

import { composer, openWithThreads } from "./keys-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "Super works as mod on Linux: Super+B and Super+K act like Ctrl+B and Ctrl+K",
  WEB,
  async ({ t3, app, screen, browser }) => {
    await openWithThreads(t3, screen, browser);
    const wrapper = browser.locator("[data-slot=sidebar-wrapper]");

    await browser.keyboard.press("Meta+b");
    await expect(screen.getByRole("combobox", "Search threads")).toBeFocused();
    await browser.keyboard.press("Meta+b");
    await expect(wrapper).toHaveAttribute("data-sidebar-state", "collapsed");
    await expect(composer(screen)).toBeFocused();
    await app.screenshot("super-b-collapsed");

    await browser.keyboard.press("Meta+k");
    const palette = screen.getByRole("dialog");
    await expect(palette).toBeVisible();
    await app.screenshot("super-k-palette");
    await browser.keyboard.press("Meta+k");
    await expect(palette).toBeHidden();
  },
);
