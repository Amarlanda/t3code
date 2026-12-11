import { expect } from "e2e";

import { chooseThreadAction, threadRow } from "./sidebar-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "Archiving a thread from its menu removes it from the sidebar, and unarchiving in Settings brings it back",
  WEB,
  async ({ t3, app, screen, browser }) => {
    const project = await t3.project("archiving");
    await t3.thread({ project, title: "Old experiment", messages: ["first"] });
    await t3.thread({ project, title: "Keep me around", messages: ["second"] });
    await t3.open();
    await expect(threadRow(screen, "Old experiment")).toBeVisible();

    // Archiving may ask first, depending on the user's settings.
    await browser.onDialog("accept");
    await chooseThreadAction(screen, "Old experiment", "Archive thread");
    await expect(threadRow(screen, "Old experiment")).toBeHidden();
    await expect(threadRow(screen, "Keep me around")).toBeVisible();
    await app.screenshot("archived");

    await t3.open("/settings/archived");
    const unarchive = screen.getByRole("button", "Unarchive Old experiment");
    await expect(unarchive).toBeVisible();
    await app.screenshot("archive-settings");
    await unarchive.tap();
    await expect(unarchive).toBeHidden();

    await t3.open();
    await expect(threadRow(screen, "Old experiment")).toBeVisible();
    await app.screenshot("unarchived");
  },
);
