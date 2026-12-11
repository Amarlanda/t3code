import { expect } from "e2e";

import { composer, expectMode, openWithThreads } from "./keys-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "Ctrl+B focuses thread search, and from the sidebar closes it back to the prompt",
  WEB,
  async ({ t3, app, screen, browser }) => {
    await openWithThreads(t3, screen, browser);
    const wrapper = browser.locator("[data-slot=sidebar-wrapper]");
    const search = screen.getByRole("combobox", "Search threads");
    await expect(wrapper).toHaveAttribute("data-sidebar-state", "expanded");

    await browser.keyboard.press("Control+b");
    await expect(search).toBeFocused();
    await expectMode(browser, "SEARCH");
    await app.screenshot("search-focused");

    await browser.keyboard.press("Control+b");
    await expect(wrapper).toHaveAttribute("data-sidebar-state", "collapsed");
    await expect(composer(screen)).toBeFocused();
    await expectMode(browser, "INSERT");
    await app.screenshot("collapsed");

    await browser.keyboard.press("Control+b");
    await expect(wrapper).toHaveAttribute("data-sidebar-state", "expanded");
    await expect(search).toBeFocused();
    await app.screenshot("reopened");
  },
);
