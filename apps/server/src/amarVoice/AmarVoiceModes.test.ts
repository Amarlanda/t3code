import { assert, describe, it } from "@effect/vitest";
import * as NodePath from "@effect/platform-node/NodePath";
import * as Effect from "effect/Effect";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import * as ProcessRunner from "../processRunner.ts";
import * as AmarVoiceModes from "./AmarVoiceModes.ts";

const result = (stdout: string, code = 0, stderr = "") => ({
  stdout,
  stderr,
  code: ChildProcessSpawner.ExitCode(code),
  timedOut: false,
  stdoutTruncated: false,
  stderrTruncated: false,
  stdoutInvalidUtf8: false,
  stderrInvalidUtf8: false,
});

const withRunner = (
  respond: (args: ReadonlyArray<string>) => ReturnType<typeof result>,
  calls: Array<ReadonlyArray<string>> = [],
) =>
  AmarVoiceModes.make("/bin/amarvoice-hook").pipe(
    Effect.provideService(ProcessRunner.ProcessRunner, {
      run: (input) => {
        calls.push(input.args);
        return Effect.succeed(respond(input.args));
      },
    }),
    Effect.provide(NodePath.layer),
  );

describe("AmarVoiceModes", () => {
  it.effect("sets the mode, then reports what the CLI resolves", () =>
    Effect.gen(function* () {
      const calls: Array<ReadonlyArray<string>> = [];
      const modes = yield* withRunner(
        (args) => result(args.length === 4 ? "/repo = full\n" : "full\n"),
        calls,
      );
      const reply = yield* modes.setMode({ cwd: "/repo", mode: "full" });
      assert.deepStrictEqual(reply, { mode: "full" });
      assert.deepStrictEqual(calls, [
        ["mode", "--repo", "/repo", "full"],
        ["mode", "--repo", "/repo"],
      ]);
    }),
  );

  it.effect("fails loudly on a non-zero exit or output it does not recognise", () =>
    Effect.gen(function* () {
      const failing = yield* withRunner(() => result("", 2, "Traceback\nValueError: bad repo"));
      const exitError = yield* Effect.flip(failing.getMode({ cwd: "/repo" }));
      assert.strictEqual(exitError.detail, "ValueError: bad repo");

      const garbled = yield* withRunner(() => result("loud\n"));
      const parseError = yield* Effect.flip(garbled.getMode({ cwd: "/repo" }));
      assert.match(parseError.detail, /unexpected output 'loud'/);
    }),
  );
});
