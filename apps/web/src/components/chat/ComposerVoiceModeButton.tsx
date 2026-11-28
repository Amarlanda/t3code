import type { AmarVoiceMode, EnvironmentId } from "@t3tools/contracts";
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
  readonly label: string;
  readonly detail: string;
  readonly Icon: LucideIcon;
  readonly color: string;
}> = [
  {
    mode: "duplex",
    label: "Duplex",
    detail: "Always listening",
    Icon: MicVocalIcon,
    color: "text-success",
  },
  {
    mode: "full",
    label: "Half duplex",
    detail: "Spoken conversation, turn by turn",
    Icon: MicIcon,
    color: "text-info",
  },
  {
    mode: "only",
    label: "Voice only",
    detail: "Spoken answer, little on screen",
    Icon: Volume2Icon,
    color: "text-violet-500",
  },
  {
    mode: "summary",
    label: "Summary",
    detail: "Main points on screen, spoken line recorded",
    Icon: SpeechIcon,
    color: "text-warning",
  },
  {
    mode: "off",
    label: "Off",
    detail: "No voice",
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
  const label = query.error
    ? `Voice mode unavailable: ${query.error}`
    : current
      ? `Voice mode: ${current.label}`
      : "Voice mode loading";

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
          <MenuGroupLabel>Voice for this repository</MenuGroupLabel>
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
                    <span>{entry.label}</span>
                    <span className="text-muted-foreground text-xs">{entry.detail}</span>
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
