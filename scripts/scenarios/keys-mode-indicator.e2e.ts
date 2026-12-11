import { expect } from "e2e";

import { composer, expectMode, leavePrompt, openWithThreads } from "./keys-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "The mode bar follows INSERT, PROMPT NORMAL and NORMAL and lists each mode's keys",
  WEB,
  async ({ t3, app, screen, browser }) => {
    await openWithThreads(t3, screen, browser);
    await expectMode(browser, "INSERT");
    await app.screenshot("insert");

    await leavePrompt(browser);
    await expect(composer(screen)).not.toBeFocused();
    await app.screenshot("normal");

    await browser.keyboard.press("i");
    await expectMode(browser, "INSERT");
    await expect(composer(screen)).toBeFocused();
    await expect(composer(screen)).toHaveText("");

    const toggle = screen.getByRole("button", "Expand shortcut helper");
    await toggle.tap();
    const collapse = screen.getByRole("button", "Collapse shortcut helper");
    await expect(collapse).toHaveAttribute("aria-expanded", "true");
    const keys = browser.locator(".shortcut-helper-keys");
    await expect(keys).toContainText("Sidebar");
    await expect(keys).toContainText("Commands");
    await expect(keys).toContainText("⌘B");
    await app.screenshot("expanded");

    await collapse.tap();
    await expect(keys).toBeHidden();
    await expect(screen.getByRole("button", "Expand shortcut helper")).toBeVisible();
  },
);
