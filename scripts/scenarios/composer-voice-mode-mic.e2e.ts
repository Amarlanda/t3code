import { expect } from "e2e";

import { openComposer } from "./composer-helpers.ts";
import { test, WEB } from "./t3.ts";

const MODE_LABELS: Record<string, string> = {
  duplex: "Duplex",
  full: "Half duplex",
  only: "Voice only",
  summary: "Summary",
  off: "Off",
};

// Only reads the host's voice mode: choosing one would run `amarvoice-hook` and change the
// developer's real voice settings, so the menu is opened and closed without a choice.
test(
  "The composer's voice-mode button resolves a state and opens and closes its mode menu",
  WEB,
  async ({ t3, app, screen }) => {
    await openComposer(t3, screen);

    const mic = screen.getByRole("button", "Voice mode", { exact: false });
    await expect(mic).toBeVisible();
    await expect(mic).not.toHaveAttribute("data-voice-mode", "loading");
    const mode = await mic.getAttribute("data-voice-mode");
    const label = mode === null ? undefined : MODE_LABELS[mode];
    if (label) await expect(mic).toHaveAccessibleName(`Voice mode: ${label}`);
    else {
      expect(mode).toBe("error");
      await expect(mic).toHaveAccessibleName(/^Voice mode unavailable: /);
    }
    await expect(mic).not.toBeExpanded();
    await app.screenshot("voice-button");

    await mic.tap();
    await expect(mic).toBeExpanded();
    await expect(screen.getByText("Voice for this repository")).toBeVisible();
    await expect(screen.getByRole("menuitemradio")).toHaveCount(5);
    for (const name of Object.values(MODE_LABELS)) {
      const item = screen.getByRole("menuitemradio", name, { exact: false }).first();
      await expect(item).toBeVisible();
      await expect(item).toBeChecked({ checked: name === label });
    }
    await app.screenshot("voice-menu-open");

    await screen.getByRole("menuitemradio").first().press("Escape");
    await expect(screen.getByText("Voice for this repository")).toBeHidden();
    await expect(mic).not.toBeExpanded();
    await expect(mic).toHaveAttribute("data-voice-mode", mode ?? "error");
    await app.screenshot("voice-menu-closed");
  },
);
