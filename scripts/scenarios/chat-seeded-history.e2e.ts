import { expect } from "e2e";

import { composer, openApp } from "./chat-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "Opening a seeded thread from the sidebar shows its earlier turns",
  WEB,
  async ({ t3, app, screen, browser }) => {
    const project = await t3.project("demo");
    await t3.thread({
      project,
      title: "Earlier work",
      messages: ["Kick off the work", "Carry on please"],
    });
    await openApp(t3, screen);

    await browser.locator("[data-thread-item]").filter({ hasText: "Earlier work" }).tap();
    await expect(screen.getByText("Kick off the work").first()).toBeVisible();
    await expect(screen.getByText("first fixture turn complete")).toBeVisible();
    await expect(screen.getByText("Carry on please").first()).toBeVisible();
    await expect(screen.getByText("second fixture turn complete")).toBeVisible();
    await expect(composer(screen)).toBeVisible();
    await app.screenshot("history");
  },
);
