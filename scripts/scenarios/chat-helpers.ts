// Shared steps for the chat-*.e2e.ts scenarios.
import type { Browser, WebApp } from "@e2e-dev/web";
import { expect, type Screen } from "e2e";

import type { T3 } from "./t3.ts";

export const composer = (screen: Screen) => screen.getByRole("textbox");

/** Opens the signed-in app and waits for the composer, so later navigation keeps the session. */
export async function openApp(t3: T3, screen: Screen) {
  await t3.open();
  await expect(composer(screen)).toBeVisible();
}

/** Opens `path` once the app is signed in. `t3.open(path)` can leave the pairing page early. */
export async function openSignedIn(t3: T3, app: WebApp, screen: Screen, path: string) {
  await openApp(t3, screen);
  await app.open(path);
}

export async function send(screen: Screen, message: string) {
  await composer(screen).fill(message);
  await composer(screen).press("Enter");
}

/** Waits for a turn to finish: the stop button is gone. */
export async function waitForTurnEnd(screen: Screen) {
  await expect(screen.getByRole("button", "Stop generation")).toBeHidden();
}

export const modelPicker = (browser: Browser) =>
  browser.locator("[data-chat-provider-model-picker]").first();

/**
 * Picks a model from the composer's picker by searching for its listed name, waits for the
 * trigger to show it, and closes the picker, which stays open for an effort choice.
 */
export async function pickModel(
  screen: Screen,
  browser: Browser,
  name: string,
  shown: string | RegExp = name,
) {
  await modelPicker(browser).tap();
  const search = screen.getByPlaceholder("Search models...");
  await search.fill(name);
  await screen.getByRole("option", name, { exact: false }).first().tap();
  await expect(modelPicker(browser)).toHaveAccessibleName(shown);
  await browser.keyboard.press("Escape");
  await expect(search).toBeHidden();
}
