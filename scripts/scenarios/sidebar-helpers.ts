// Helpers for the sidebar scenarios: finding a thread's row, its section, and its action menu.
import type { Locator, Screen } from "e2e";
import type { Browser } from "@e2e-dev/web";

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A thread's sidebar row. Its accessible name is "title, status, project". */
export const threadRow = (screen: Screen, title: string): Locator =>
  screen.getByRole("button", new RegExp(`^${escapeRegExp(title)}(,|$)`));

/** A thread's row in the search results list. */
export const searchResult = (screen: Screen, title: string): Locator =>
  screen
    .getByRole("listbox", "Thread search results")
    .getByRole("option", new RegExp(`^${escapeRegExp(title)}(,|$)`));

export type SidebarSection = "pinned" | "working" | "active" | "snoozed" | "settled";

/**
 * Which section a thread's row is rendered in, or null when no row shows it. The list is flat:
 * each section's rows follow its marker, so the section is the last marker before the row.
 */
export const sectionOf = (browser: Browser, title: string): Promise<SidebarSection | null> =>
  browser.evaluate((wanted: string) => {
    // Runs in the page; the scripts package has no DOM types.
    const { document } = globalThis as unknown as {
      document: {
        querySelectorAll: (
          selector: string,
        ) => Iterable<{ getAttribute: (name: string) => string | null }>;
      };
    };
    const sectionByMarker: Record<string, string> = {
      "sidebar-pinned-header": "pinned",
      "sidebar-working-header": "working",
      "sidebar-pinned-divider": "active",
      "sidebar-snoozed-header": "snoozed",
      "sidebar-settled-header": "settled",
    };
    let section: string | null = null;
    const nodes = document.querySelectorAll(
      "[data-testid^='sidebar-'][data-testid$='-header'], [data-testid='sidebar-pinned-divider'], [data-testid^='sidebar-row-']",
    );
    for (const node of nodes) {
      const testId = node.getAttribute("data-testid") ?? "";
      if (testId in sectionByMarker) {
        section = sectionByMarker[testId] ?? null;
        continue;
      }
      const label = node.getAttribute("aria-label") ?? "";
      if (label === wanted || label.startsWith(`${wanted},`)) return section;
    }
    return null;
  }, title) as Promise<SidebarSection | null>;

/** Opens a thread's context menu and picks one item from it. */
export async function chooseThreadAction(screen: Screen, title: string, item: string) {
  await threadRow(screen, title).secondaryTap();
  await screen.getByRole("menuitem", item).tap();
}
