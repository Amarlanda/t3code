import {
  createEnvironmentRpcCommand,
  createEnvironmentRpcQueryAtomFamily,
} from "@t3tools/client-runtime/state/runtime";
import { WS_METHODS } from "@t3tools/contracts";

import { connectionAtomRuntime } from "../connection/runtime";

export const amarVoiceMode = createEnvironmentRpcQueryAtomFamily(connectionAtomRuntime, {
  label: "environment-data:amar-voice:mode",
  tag: WS_METHODS.amarVoiceGetMode,
  // The CLI also changes modes from terminals, so reopening the menu re-reads it.
  staleTimeMs: 0,
  idleTtlMs: 5 * 60_000,
});

export const amarVoiceSetMode = createEnvironmentRpcCommand(connectionAtomRuntime, {
  label: "environment-data:amar-voice:set-mode",
  tag: WS_METHODS.amarVoiceSetMode,
});
