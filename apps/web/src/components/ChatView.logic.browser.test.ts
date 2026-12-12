import { expect, it } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { shouldRefocusComposerOnWindowFocus } from "./ChatView.logic";

it("preserves NORMAL and keyboard focus on window return while clicked sidebar rows yield", async () => {
  expect(shouldRefocusComposerOnWindowFocus(null, null)).toBe(false);
  expect(shouldRefocusComposerOnWindowFocus(document.body, null)).toBe(false);
  const list = document.createElement("ul");
  const row = (name: string) => {
    const element = document.createElement("div");
    element.setAttribute("role", "button");
    element.tabIndex = 0;
    element.dataset.sidebarRow = name;
    element.textContent = name;
    list.append(element);
    return element;
  };
  const clicked = row("Clicked thread");
  const tabbed = row("Tabbed thread");
  const conversation = document.createElement("div");
  conversation.dataset.workspaceArea = "conversation";
  conversation.tabIndex = -1;
  conversation.textContent = "Conversation";
  const actions = document.createElement("div");
  actions.dataset.workspaceArea = "details";
  actions.dataset.threadLauncherGroup = "";
  const launcher = document.createElement("button");
  launcher.textContent = "Open in VS Code";
  actions.append(launcher);
  document.body.append(list, conversation, actions);
  using _elements = {
    [Symbol.dispose]: () => {
      list.remove();
      conversation.remove();
      actions.remove();
    },
  };

  await userEvent.click(conversation);
  expect(document.activeElement).toBe(conversation);
  expect(shouldRefocusComposerOnWindowFocus(document.activeElement, document.getSelection())).toBe(
    false,
  );

  await userEvent.click(clicked);
  expect(document.activeElement).toBe(clicked);
  expect(shouldRefocusComposerOnWindowFocus(document.activeElement, document.getSelection())).toBe(
    true,
  );

  await userEvent.tab();
  expect(document.activeElement).toBe(tabbed);
  expect(shouldRefocusComposerOnWindowFocus(document.activeElement, document.getSelection())).toBe(
    false,
  );

  await userEvent.tab();
  expect(document.activeElement).toBe(launcher);
  expect(shouldRefocusComposerOnWindowFocus(document.activeElement, document.getSelection())).toBe(
    false,
  );
});
