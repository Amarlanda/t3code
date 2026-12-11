import { expect } from "e2e";

import { chooseThreadAction, sectionOf, threadRow } from "./sidebar-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "Pinning a thread from its menu moves it into Pinned, and unpinning moves it back",
  WEB,
  async ({ t3, app, screen, browser }) => {
    const project = await t3.project("pins");
    await t3.thread({ project, title: "Pin me please", messages: ["first"] });
    await t3.thread({ project, title: "Stay active", messages: ["second"] });
    await t3.open();

    await expect(threadRow(screen, "Pin me please")).toBeVisible();
    await expect.poll(() => sectionOf(browser, "Pin me please")).toBe("active");

    await chooseThreadAction(screen, "Pin me please", "Pin thread");
    // Pinning opens the colour picker; closing it keeps the default colour.
    const picker = screen.getByRole("dialog", "Choose pinned tab colour");
    await expect(picker).toBeVisible();
    await browser.keyboard.press("Escape");
    await expect(picker).toBeHidden();

    await expect.poll(() => sectionOf(browser, "Pin me please")).toBe("pinned");
    await expect(
      threadRow(screen, "Pin me please").getByRole("button", "Unpin thread"),
    ).toBeVisible();
    await expect.poll(() => sectionOf(browser, "Stay active")).toBe("active");
    await app.screenshot("pinned");

    await chooseThreadAction(screen, "Pin me please", "Unpin thread");
    await expect.poll(() => sectionOf(browser, "Pin me please")).toBe("active");
    await expect(
      threadRow(screen, "Pin me please").getByRole("button", "Unpin thread"),
    ).toBeHidden();
    await app.screenshot("unpinned");
  },
);
