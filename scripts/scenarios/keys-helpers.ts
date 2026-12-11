// Shared setup for the keyboard scenarios (`keys-*.e2e.ts`).
import type { Browser } from "@e2e-dev/web";
import type { Screen } from "e2e";
import { expect } from "e2e";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import { T3_HOME } from "../e2e.config.ts";
import { runPromise, type T3 } from "./t3.ts";

/** Sidebar order is newest first, so the list reads Gamma, Beta, Alpha. */
export const THREADS = ["Alpha thread", "Beta thread", "Gamma thread"] as const;

/** One project with three finished replay threads, then the signed-in app on a new-thread draft. */
export async function openWithThreads(t3: T3, screen: Screen, browser: Browser) {
  const project = await t3.project("demo");
  for (const title of THREADS) await t3.thread({ project, title, messages: ["first"] });
  await t3.open();
  await expect(composer(screen)).toBeFocused();
  for (const title of THREADS) await expect(threadRow(browser, title)).toBeVisible();
}

export const composer = (screen: Screen) => screen.getByTestId("composer-editor");

/** A thread's row in the sidebar tree, the element the tree's arrow keys focus. */
export const threadRow = (browser: Browser, title: string) =>
  browser.locator(`[data-sidebar-row][aria-label^="${title},"]`);

/** The fork's mode bar: `data-vim-mode` holds INSERT, NORMAL, SIDEBAR, and the rest. */
export async function expectMode(browser: Browser, mode: string) {
  await expect(browser.locator(".shortcut-helper")).toHaveAttribute("data-vim-mode", mode);
  await expect(browser.locator(".shortcut-helper-toggle")).toContainText(`-- ${mode} --`);
}

/** Leaves the prompt: the first Escape enters the prompt's Vim normal mode, the second NORMAL. */
export async function leavePrompt(browser: Browser) {
  await browser.keyboard.press("Escape");
  await expectMode(browser, "PROMPT NORMAL");
  await browser.keyboard.press("Escape");
  await expectMode(browser, "NORMAL");
}

const decodeEvent = Schema.decodeUnknownEffect(
  Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown)),
);

/** Every UI activity event the scenario server has journaled so far, oldest first. */
export const readUiActivity = () =>
  runPromise(
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const directory = path.join(T3_HOME, "userdata/logs/ui-activity");
      if (!(yield* fs.exists(directory))) return [];
      const files = (yield* fs.readDirectory(directory)).toSorted();
      const events: Array<Record<string, unknown>> = [];
      for (const file of files) {
        const text = yield* fs.readFileString(path.join(directory, file));
        for (const line of text.split("\n")) if (line) events.push(yield* decodeEvent(line));
      }
      return events;
    }),
  );

/** Opens a thread from the sidebar and waits until its row is the current one. */
export async function openThread(browser: Browser, title: string) {
  await threadRow(browser, title).tap();
  await expectCurrentThread(browser, title);
}

export async function expectCurrentThread(browser: Browser, title: string) {
  await expect(threadRow(browser, title)).toHaveAttribute("aria-current", "page");
}
