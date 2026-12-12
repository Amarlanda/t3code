import type { AmarVoiceMode, EnvironmentId } from "@t3tools/contracts";
import { msg, T, useGT, useMessages, type Msg } from "gt-react";
import {
  MicIcon,
  MicOffIcon,
  MicVocalIcon,
  SpeechIcon,
  TriangleAlertIcon,
  Volume2Icon,
  type LucideIcon,
} from "lucide-react";

import { cn } from "~/lib/utils";
import { amarVoiceMode, amarVoiceSetMode } from "~/state/amarVoice";
import { useEnvironmentQuery } from "~/state/query";
import { useAtomCommand } from "~/state/use-atom-command";
import { Button } from "../ui/button";
import {
  Menu,
  MenuGroup,
  MenuGroupLabel,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "../ui/menu";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import { useComposerMenuProps } from "./composerEventScope";

const MODES: ReadonlyArray<{
  readonly mode: AmarVoiceMode;
  readonly label: string | Msg;
  readonly detail: string;
  readonly Icon: LucideIcon;
  readonly color: string;
}> = [
  {
    mode: "duplex",
    label: msg({ context: "voice mode" })`Duplex`,
    detail: msg("Always listening"),
    Icon: MicVocalIcon,
    color: "text-success",
  },
  {
    mode: "full",
    label: msg("Half duplex"),
    detail: msg("Spoken conversation, turn by turn"),
    Icon: MicIcon,
    color: "text-info",
  },
  {
    mode: "only",
    label: msg("Voice only"),
    detail: msg("Spoken answer, little on screen"),
    Icon: Volume2Icon,
    color: "text-violet-500",
  },
  {
    mode: "summary",
    label: msg({ context: "voice mode" })`Summary`,
    detail: msg("Main points on screen, spoken line recorded"),
    Icon: SpeechIcon,
    color: "text-warning",
  },
  {
    mode: "off",
    label: msg({ context: "voice mode" })`Off`,
    detail: msg("No voice"),
    Icon: MicOffIcon,
    color: "text-muted-foreground",
  },
];

/** The host's Amar Voice mode for this thread's repository, set through `amarvoice-hook`. */
export function ComposerVoiceModeButton({
  environmentId,
  cwd,
}: {
  readonly environmentId: EnvironmentId;
  readonly cwd: string;
}) {
  const query = useEnvironmentQuery(amarVoiceMode({ environmentId, input: { cwd } }));
  const setMode = useAtomCommand(amarVoiceSetMode);
  const menuProps = useComposerMenuProps();
  const current = MODES.find((entry) => entry.mode === query.data?.mode) ?? null;
  const Icon = query.error ? TriangleAlertIcon : (current?.Icon ?? MicIcon);
  const gt = useGT();
  const m = useMessages();
  const label = query.error
    ? gt`Voice mode unavailable: ${{ error: String(query.error) }}`
    : current
      ? gt`Voice mode: ${{ mode: m(current.label) }}`
      : gt`Voice mode loading`;

  return (
    <Menu
      onOpenChange={(open) => {
        if (open) query.refresh();
      }}
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <MenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={label}
                  data-voice-mode={query.error ? "error" : (current?.mode ?? "loading")}
                />
              }
            />
          }
        >
          <Icon
            className={cn(
              query.error ? "text-destructive" : (current?.color ?? "text-muted-foreground/50"),
            )}
          />
        </TooltipTrigger>
        <TooltipPopup>{label}</TooltipPopup>
      </Tooltip>
      <MenuPopup align="start" side="top" {...menuProps}>
        <MenuGroup>
          <MenuGroupLabel>
            <T>Voice for this repository</T>
          </MenuGroupLabel>
          <MenuRadioGroup
            value={current?.mode ?? ""}
            onValueChange={(value) => {
              const next = MODES.find((entry) => entry.mode === value);
              if (!next) return;
              void setMode({ environmentId, input: { cwd, mode: next.mode } }).then(() =>
                query.refresh(),
              );
            }}
          >
            {MODES.map((entry) => (
              <MenuRadioItem key={entry.mode} value={entry.mode} closeOnClick>
                <span className="flex min-w-0 items-center gap-2">
                  <entry.Icon className={cn("size-4", entry.color)} aria-hidden="true" />
                  <span className="flex min-w-0 flex-col">
                    <span>{m(entry.label)}</span>
                    <span className="text-muted-foreground text-xs">{m(entry.detail)}</span>
                  </span>
                </span>
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        </MenuGroup>
      </MenuPopup>
    </Menu>
  );
}
