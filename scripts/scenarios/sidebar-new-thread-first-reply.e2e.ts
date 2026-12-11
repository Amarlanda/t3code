import { expect } from "e2e";

import { sectionOf, threadRow } from "./sidebar-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "A brand-new thread shows its first reply without reloading, and again after leaving and returning",
  WEB,
  async ({ t3, app, screen, browser }) => {
    const project = await t3.project("fresh", { "src/math.ts": "export const sum = 1 + 1;\n" });
    await t3.thread({ project, title: "Some other thread", messages: ["first"] });
    await t3.open();
    await expect(threadRow(screen, "Some other thread")).toBeVisible();

    // The app opens on a draft; sending creates the thread on the server.
    await screen.getByTestId("composer-editor").fill("Give me a short tour");
    await screen.getByTestId("composer-editor").press("Enter");

    const stop = screen.getByRole("button", "Stop generation");
    await expect(stop).toBeVisible();
    await expect(
      screen.getByText("The project has a single math module", { exact: false }),
    ).toBeVisible();
    await app.screenshot("first-reply-streaming");
    await expect(screen.getByText("This turn is a replay.", { exact: false })).toBeVisible();
    await expect(stop).toBeHidden();

    const fresh = threadRow(screen, "Give me a short tour");
    await expect(fresh).toBeVisible();
    await expect.poll(() => sectionOf(browser, "Give me a short tour")).toBe("active");
    await app.screenshot("first-reply-finished");

    // Its content loads again when it is opened anew.
    await threadRow(screen, "Some other thread").tap();
    await expect(screen.getByText("This turn is a replay.", { exact: false })).toBeHidden();
    await fresh.tap();
    await expect(screen.getByText("This turn is a replay.", { exact: false })).toBeVisible();
    await expect(screen.getByText("Give me a short tour").first()).toBeVisible();
    await app.screenshot("reopened");
  },
);
