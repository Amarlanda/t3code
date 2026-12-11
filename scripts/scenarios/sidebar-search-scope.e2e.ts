import { expect } from "e2e";

import { searchResult, threadRow } from "./sidebar-helpers.ts";
import { test, WEB } from "./t3.ts";

test(
  "Sidebar search finds threads by title or by message text, and clearing it restores the list",
  WEB,
  async ({ t3, app, screen }) => {
    const project = await t3.project("search");
    // Seeded user messages are agent-authored and not indexed, so message search finds the
    // replay replies: showcase writes about `clamp`, multi-turn says "fixture turn complete".
    await t3.thread({
      project,
      title: "Quartz harbour plan",
      messages: ["Give me a short tour"],
      model: "showcase",
    });
    await t3.thread({ project, title: "Velvet orchard notes", messages: ["first"] });
    await t3.open();
    await expect(threadRow(screen, "Quartz harbour plan")).toBeVisible();
    await expect(threadRow(screen, "Velvet orchard notes")).toBeVisible();

    const search = screen.getByRole("combobox", "Search threads");
    const scope = screen.getByRole("group", "Search in");
    const noResults = screen.getByRole("status").filter({ hasText: "No threads found" });

    // Titles: a title word finds its thread; a word only in a reply finds nothing.
    await search.fill("Quartz");
    await scope.getByRole("button", "Titles").tap();
    await expect(searchResult(screen, "Quartz harbour plan")).toBeVisible();
    await expect(searchResult(screen, "Velvet orchard notes")).toBeHidden();
    await app.screenshot("titles");
    await search.fill("clamp");
    await expect(noResults).toBeVisible();

    // Messages: the same word now finds the thread whose reply holds it; a title word does not.
    await scope.getByRole("button", "Messages").tap();
    await expect(searchResult(screen, "Quartz harbour plan")).toBeVisible();
    await expect(searchResult(screen, "Velvet orchard notes")).toBeHidden();
    await app.screenshot("messages");
    await search.fill("Velvet");
    await expect(noResults).toBeVisible();

    // All: both kinds of match.
    await scope.getByRole("button", "All").tap();
    await expect(searchResult(screen, "Velvet orchard notes")).toBeVisible();
    await search.fill("fixture");
    await expect(searchResult(screen, "Velvet orchard notes")).toBeVisible();
    await expect(searchResult(screen, "Quartz harbour plan")).toBeHidden();

    await screen.getByRole("button", "Clear thread search").tap();
    await expect(search).toHaveValue("");
    await expect(screen.getByRole("listbox", "Thread search results")).toBeHidden();
    await expect(scope).toBeHidden();
    await expect(threadRow(screen, "Quartz harbour plan")).toBeVisible();
    await expect(threadRow(screen, "Velvet orchard notes")).toBeVisible();
    await app.screenshot("cleared");
  },
);
