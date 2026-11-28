import {
  AmarVoiceCliError,
  AmarVoiceMode,
  type AmarVoiceGetModeInput,
  type AmarVoiceModeResult,
  type AmarVoiceSetModeInput,
} from "@t3tools/contracts";
import * as Config from "effect/Config";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import * as ProcessRunner from "../processRunner.ts";

/** Reads and sets the host's per-repository Amar Voice mode through its `amarvoice-hook` CLI. */
export class AmarVoiceModes extends Context.Service<
  AmarVoiceModes,
  {
    readonly getMode: (
      input: AmarVoiceGetModeInput,
    ) => Effect.Effect<AmarVoiceModeResult, AmarVoiceCliError>;
    readonly setMode: (
      input: AmarVoiceSetModeInput,
    ) => Effect.Effect<AmarVoiceModeResult, AmarVoiceCliError>;
  }
>()("t3/amarVoice/AmarVoiceModes") {}

const decodeMode = Schema.decodeUnknownOption(AmarVoiceMode);

export const make = Effect.fn("AmarVoiceModes.make")(function* (cliPath?: string) {
  const runner = yield* ProcessRunner.ProcessRunner;
  const path = yield* Path.Path;
  const home = yield* Config.String("HOME").pipe(Config.option);
  const command =
    cliPath ??
    (home._tag === "Some" ? path.join(home.value, ".local", "bin", "amarvoice-hook") : null);

  const run = Effect.fn("AmarVoiceModes.run")(function* (args: ReadonlyArray<string>) {
    const label = ["amarvoice-hook", ...args].join(" ");
    if (command === null) {
      return yield* new AmarVoiceCliError({ command: label, detail: "HOME is not set" });
    }
    const output = yield* runner
      .run({ command, args, timeout: "10 seconds" })
      .pipe(
        Effect.mapError(
          (cause) => new AmarVoiceCliError({ command: label, detail: cause.message }),
        ),
      );
    if (output.code !== 0) {
      const detail = output.stderr.trim().split("\n").at(-1) || `exited with ${output.code}`;
      return yield* new AmarVoiceCliError({ command: label, detail });
    }
    return output.stdout.trim();
  });

  const readMode = Effect.fn("AmarVoiceModes.readMode")(function* (cwd: string) {
    const stdout = yield* run(["mode", "--repo", cwd]);
    const mode = decodeMode(stdout);
    if (mode._tag === "None") {
      return yield* new AmarVoiceCliError({
        command: `amarvoice-hook mode --repo ${cwd}`,
        detail: `unexpected output '${stdout.slice(0, 80)}'`,
      });
    }
    return { mode: mode.value };
  });

  return AmarVoiceModes.of({
    getMode: Effect.fn("AmarVoiceModes.getMode")(function* (input) {
      return yield* readMode(input.cwd);
    }),
    // Read back after writing so the reply is what the CLI resolves, not what was asked for.
    setMode: Effect.fn("AmarVoiceModes.setMode")(function* (input) {
      yield* run(["mode", "--repo", input.cwd, input.mode]);
      return yield* readMode(input.cwd);
    }),
  });
});

export const layer = Layer.effect(AmarVoiceModes, make());
