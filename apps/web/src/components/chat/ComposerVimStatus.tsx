import { msg, useMessages } from "gt-react";
import { useRef, useSyncExternalStore } from "react";

import { cn } from "~/lib/utils";
import { COMPOSER_VIM_MODE_EVENT } from "../composerVimExtension";

function subscribe(onChange: () => void) {
  document.addEventListener(COMPOSER_VIM_MODE_EVENT, onChange);
  return () => document.removeEventListener(COMPOSER_VIM_MODE_EVENT, onChange);
}

const STATUS = {
  insert: { label: "IN", title: msg("Vim insert mode"), shape: "rounded-full", color: "info" },
  normal: { label: "NM", title: msg("Vim normal mode"), shape: "rounded-[2px]", color: "warning" },
  visual: { label: "VI", title: msg("Vim visual mode"), shape: "rounded-none", color: "warning" },
} as const;

/** The prompt's Vim mode, coloured like the composer outline and shaped per mode. */
export function ComposerVimStatus() {
  const ref = useRef<HTMLSpanElement>(null);
  const m = useMessages();
  const mode = useSyncExternalStore(
    subscribe,
    () =>
      ref.current
        ?.closest("form")
        ?.querySelector('[data-testid="composer-editor"]')
        ?.getAttribute("data-vim-mode") ?? "insert",
    () => "insert",
  );
  const status =
    mode === "normal" ? STATUS.normal : mode.startsWith("visual") ? STATUS.visual : STATUS.insert;
  return (
    <span
      ref={ref}
      role="status"
      aria-label={m(status.title)}
      data-composer-vim-status={mode}
      className={cn(
        "inline-flex h-4 min-w-6 items-center justify-center border px-1 font-mono text-3xs font-semibold leading-none select-none",
        status.shape,
        status.color === "info"
          ? "border-info/60 bg-info/12 text-info"
          : "border-warning/70 bg-warning/16 text-warning",
      )}
    >
      {status.label}
    </span>
  );
}
