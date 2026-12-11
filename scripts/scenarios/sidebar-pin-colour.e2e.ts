import { expect } from "e2e";

import { chooseThreadAction, threadRow } from "./sidebar-helpers.ts";
import { test, WEB } from "./t3.ts";

// The row draws its pin colour as a 3px stripe and a faint tint of the same colour.
const BLUE = /background-image: linear-gradient\(90deg, rgb\(59, 130, 246\) 0px/;
const PINK = /background-image: linear-gradient\(90deg, rgb\(236, 72, 153\) 0px/;

test(
  "A pinned thread's colour can be changed from its menu and survives a reload",
  WEB,
  async ({ t3, app, screen, browser }) => {
    const project = await t3.project("colours");
    await t3.thread({ project, title: "Colourful thread", messages: ["first"] });
    await t3.open();

    const row = threadRow(screen, "Colourful thread");
    await expect(row).toBeVisible();
    await expect(row).not.toHaveAttribute("style", BLUE);

    // Only a pinned thread offers a colour.
    await row.secondaryTap();
    await expect(screen.getByRole("menuitem", "Pin thread")).toBeVisible();
    await expect(screen.getByRole("menuitem", "Change pin colour")).toBeHidden();
    await screen.getByRole("menuitem", "Pin thread").tap();

    // Pinning offers the colours straight away, with blue chosen.
    const picker = screen.getByRole("dialog", "Choose pinned tab colour");
    await expect(picker).toBeVisible();
    await expect(picker.getByRole("button", "Blue")).toHaveAttribute("aria-pressed", "true");
    await browser.keyboard.press("Escape");
    await expect(picker).toBeHidden();
    await expect(row).toHaveAttribute("style", BLUE);

    await chooseThreadAction(screen, "Colourful thread", "Change pin colour");
    await expect(picker).toBeVisible();
    await app.screenshot("picker");
    await picker.getByRole("button", "Pink").tap();
    await expect(picker).toBeHidden();
    await expect(row).toHaveAttribute("style", PINK);
    await app.screenshot("pink");

    await browser.reload();
    await expect(row).toHaveAttribute("style", PINK);
    await chooseThreadAction(screen, "Colourful thread", "Change pin colour");
    await expect(picker.getByRole("button", "Pink")).toHaveAttribute("aria-pressed", "true");
    await app.screenshot("pink-after-reload");

    // Back to the default, then unpinned rows carry no colour.
    await picker.getByRole("button", "Blue").tap();
    await expect(row).toHaveAttribute("style", BLUE);
    await chooseThreadAction(screen, "Colourful thread", "Unpin thread");
    await expect(row).not.toHaveAttribute("style", BLUE);
  },
);
