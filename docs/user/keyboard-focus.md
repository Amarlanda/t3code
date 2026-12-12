# Keyboard focus

Navigate T3 Code's workspace, sidebar, and settings entirely from the keyboard on web and desktop. See [Keybindings](./keybindings.md) to customize shortcuts.

## Move between workspace areas

Use `Tab` and `Shift+Tab` to move between controls. In NORMAL mode, `Tab` and
`Shift+Tab` cycle between visible workspace areas: the Threads sidebar, conversation,
composer, and open panels (or the section list and content pane in Settings). Each area
remembers its last focused control, and hidden areas are skipped. **Focus Next Workspace
Area** and **Focus Previous Workspace Area** are also in the command palette and can be
assigned custom shortcuts in Settings → Keybindings. No function keys are required.

## Leave and return to typing

Escape leaves the message input and enters NORMAL mode. If a composer menu is open,
Escape closes that menu first. In NORMAL mode, press `i` to focus the message input and
return to INSERT mode. Other letter keys do not start typing in the message input.

From NORMAL mode, Left Arrow or `h` focuses the Threads sidebar. From the sidebar,
Right Arrow or `l` returns to the conversation in NORMAL mode. Right Arrow or `l` from the conversation
opens the thread details and focuses the first editor action. In the actions, use
Up/Down to choose and Enter to launch; Left Arrow or `h` returns to the conversation
in NORMAL mode. These navigation keys leave the message input unfocused.

You can also focus the input by clicking it or using a workspace focus command.

## Browse threads and settings

- `Tab`: Moves through each thread row and its actions.
- `Up` / `Down`: Moves between threads (or Settings sections) without opening them.
- `Enter`: Opens the focused thread or toggles a group.
- `Left` / `h`: Collapses a group or selects its parent.
- `Right` / `l`: Returns to the conversation in NORMAL mode.
- `r`: Renames the focused thread.
- `m` (or Context Menu key): Opens the focused thread's menu (`Esc` closes it).

## Terminal layouts

**Command+T** opens or hides the terminal. **Command+J** cycles between bottom half,
side by side, and full workspace. The layout buttons in the terminal header offer
the same choices. Switching layouts keeps the shell session running; hiding the
terminal returns focus to the message input. Control works as an alternative modifier.

## Inspect a desktop element

On desktop, hold Shift while right-clicking to reach **Inspect Element** in areas with
their own menus. Streamed browser pages keep their page interactions; this shortcut does
not inspect their remote page content.

## Focus behavior

- Closing the command palette returns focus to the composer in chat (or the previous control elsewhere). Choosing a workspace focus command moves to that area instead.
- While the command palette or model picker is open, number shortcuts select its entries instead of switching threads.
- If you resume typing in the composer while a terminal is starting, the composer keeps focus when the terminal finishes loading.
