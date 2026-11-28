import * as Schema from "effect/Schema";
import { TrimmedNonEmptyString } from "./baseSchemas.ts";

/** Amar Voice modes as the host's `amarvoice-hook` CLI names them. */
export const AmarVoiceMode = Schema.Literals(["duplex", "full", "only", "summary", "off"]);
export type AmarVoiceMode = typeof AmarVoiceMode.Type;

export const AmarVoiceGetModeInput = Schema.Struct({ cwd: TrimmedNonEmptyString });
export type AmarVoiceGetModeInput = typeof AmarVoiceGetModeInput.Type;

export const AmarVoiceSetModeInput = Schema.Struct({
  cwd: TrimmedNonEmptyString,
  mode: AmarVoiceMode,
});
export type AmarVoiceSetModeInput = typeof AmarVoiceSetModeInput.Type;

export const AmarVoiceModeResult = Schema.Struct({ mode: AmarVoiceMode });
export type AmarVoiceModeResult = typeof AmarVoiceModeResult.Type;

export class AmarVoiceCliError extends Schema.TaggedError<AmarVoiceCliError>()(
  "AmarVoiceCliError",
  {
    command: Schema.String,
    detail: Schema.String,
  },
) {
  override get message(): string {
    return `${this.command}: ${this.detail}`;
  }
}
