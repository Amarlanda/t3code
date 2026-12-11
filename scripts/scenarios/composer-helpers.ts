// Shared steps for the composer Vim and voice-mode scenarios.
import type { Browser } from "@e2e-dev/web";
import { expect, type Screen } from "e2e";

import type { T3 } from "./t3.ts";

/** Opens the app on a fresh project and focuses its prompt, which starts in Vim insert mode. */
export async function openComposer(t3: T3, screen: Screen) {
  await t3.project("vim-demo");
  await t3.open();
  const editor = screen.getByTestId("composer-editor");
  await editor.tap();
  await expect(editor).toBeFocused();
  await expect(editor).toHaveAttribute("data-vim-mode", "insert");
  return editor;
}

/** The IN / NM / VI badge right of the paper-clip, found by its accessible name. */
export const vimStatus = (screen: Screen, mode: "insert" | "normal" | "visual") =>
  screen.getByRole("status", `Vim ${mode} mode`);

/** The app-wide shortcut helper, which reads `-- <MODE> --`. */
export const shortcutHelperMode = (screen: Screen, mode: string) =>
  screen.getByText(`-- ${mode} --`);

// `browser.evaluate` takes these as source strings: the scripts package has no DOM types.

/**
 * Which theme colour the composer surface's outline is painted in. CSS colours have no
 * locator matcher, so this reads the computed style once; call it after the mode has settled.
 */
export function composerOutlineColor(browser: Browser) {
  return browser.evaluate<string>(`(() => {
    const surface = document.querySelector('[data-chat-composer-surface="true"]');
    if (!surface) return "missing";
    const outline = getComputedStyle(surface);
    if (outline.outlineStyle === "none") return "none";
    const resolve = (token) => {
      const probe = document.createElement("span");
      probe.style.color = "var(" + token + ")";
      surface.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    };
    if (outline.outlineColor === resolve("--info")) return "info";
    if (outline.outlineColor === resolve("--warning")) return "warning";
    return "other: " + outline.outlineColor;
  })()`);
}

/** The prompt's lines, one per paragraph, read once from the DOM. */
export function promptLines(browser: Browser) {
  return browser.evaluate<ReadonlyArray<string>>(
    `Array.from(document.querySelectorAll('[data-testid="composer-editor"] > p'), (line) => line.textContent ?? "")`,
  );
}
