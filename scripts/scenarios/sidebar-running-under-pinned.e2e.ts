import { expect } from "e2e";

import { chooseThreadAction, sectionOf, threadRow } from "./sidebar-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "A running thread sits in Working under Pinned while its turn runs, then returns to Active",
  WEB,
  async ({ t3, app, screen, browser }) => {
    const project = await t3.project("running", {
      "src/math.ts": "export const sum = 1 + 1;\n",
    });
    await t3.thread({ project, title: "Pinned neighbour", messages: ["first"] });
    await t3.thread({ project, title: "Busy worker", messages: ["warm up"], model: "showcase" });
    await t3.thread({ project, title: "Idle bystander", messages: ["third"] });
    await t3.open();

    await chooseThreadAction(screen, "Pinned neighbour", "Pin thread");
    await browser.keyboard.press("Escape");
    await expect.poll(() => sectionOf(browser, "Pinned neighbour")).toBe("pinned");
    await expect.poll(() => sectionOf(browser, "Busy worker")).toBe("active");
    await expect(screen.getByTestId("sidebar-working-header")).toBeHidden();

    await threadRow(screen, "Busy worker").tap();
    await screen.getByTestId("composer-editor").fill("Give me a short tour");
    await screen.getByTestId("composer-editor").press("Enter");

    const stop = screen.getByRole("button", "Stop generation");
    await expect(stop).toBeVisible();
    await expect(screen.getByTestId("sidebar-working-header")).toBeVisible();
    await expect.poll(() => sectionOf(browser, "Busy worker")).toBe("working");
    await expect.poll(() => sectionOf(browser, "Pinned neighbour")).toBe("pinned");
    await expect.poll(() => sectionOf(browser, "Idle bystander")).toBe("active");
    await expect(stop).toBeVisible();
    await app.screenshot("running-under-pinned");

    await expect(screen.getByText("This turn is a replay.", { exact: false })).toBeVisible();
    await expect(stop).toBeHidden();
    await expect.poll(() => sectionOf(browser, "Busy worker")).toBe("active");
    await expect(screen.getByTestId("sidebar-working-header")).toBeHidden();
    await app.screenshot("finished");
  },
);
