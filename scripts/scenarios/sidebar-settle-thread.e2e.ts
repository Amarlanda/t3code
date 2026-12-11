import { expect } from "e2e";

import { chooseThreadAction, sectionOf } from "./sidebar-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "Settling a thread from its menu moves it to Settled, and un-settling brings it back to Active",
  WEB,
  async ({ t3, app, screen, browser }) => {
    const project = await t3.project("settling");
    await t3.thread({ project, title: "Finished work", messages: ["first"] });
    await t3.thread({ project, title: "Ongoing work", messages: ["second"] });
    await t3.open();
    await expect.poll(() => sectionOf(browser, "Finished work")).toBe("active");

    const shelf = screen.getByTestId("sidebar-settled-shelf-toggle");
    await expect(shelf).toHaveText(/Settled\s*0/);

    await chooseThreadAction(screen, "Finished work", "Settle thread");
    await expect(shelf).toHaveText(/Settled\s*1/);
    // The shelf starts closed, so the settled row leaves the list until it is opened.
    await expect.poll(() => sectionOf(browser, "Finished work")).toBe(null);
    await shelf.tap();
    await expect.poll(() => sectionOf(browser, "Finished work")).toBe("settled");
    await expect.poll(() => sectionOf(browser, "Ongoing work")).toBe("active");
    await app.screenshot("settled");

    await chooseThreadAction(screen, "Finished work", "Un-settle thread");
    await expect(shelf).toHaveText(/Settled\s*0/);
    await expect.poll(() => sectionOf(browser, "Finished work")).toBe("active");
    await app.screenshot("unsettled");
  },
);
