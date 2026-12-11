import { expect } from "e2e";

import { chooseThreadAction, threadRow } from "./sidebar-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "Renaming a thread from its menu saves the new title, and renaming it back restores it",
  WEB,
  async ({ t3, app, screen, browser }) => {
    const project = await t3.project("names");
    await t3.thread({ project, title: "Original title", messages: ["first"] });
    await t3.open();
    await expect(threadRow(screen, "Original title")).toBeVisible();

    await chooseThreadAction(screen, "Original title", "Rename thread");
    const input = screen.getByRole("textbox", "Thread title");
    await expect(input).toHaveValue("Original title");
    await input.fill("Renamed by scenario");
    await app.screenshot("renaming");
    await input.press("Enter");
    await expect(input).toBeHidden();
    await expect(threadRow(screen, "Renamed by scenario")).toBeVisible();
    await expect(threadRow(screen, "Original title")).toBeHidden();

    // The title is the server's, not only the row's.
    await browser.reload();
    await expect(threadRow(screen, "Renamed by scenario")).toBeVisible();
    await app.screenshot("renamed-after-reload");

    // Escape abandons an edit.
    await chooseThreadAction(screen, "Renamed by scenario", "Rename thread");
    await input.fill("Thrown away");
    await input.press("Escape");
    await expect(input).toBeHidden();
    await expect(threadRow(screen, "Renamed by scenario")).toBeVisible();

    await chooseThreadAction(screen, "Renamed by scenario", "Rename thread");
    await input.fill("Original title");
    await input.press("Enter");
    await expect(threadRow(screen, "Original title")).toBeVisible();
    await expect(threadRow(screen, "Renamed by scenario")).toBeHidden();
  },
);
