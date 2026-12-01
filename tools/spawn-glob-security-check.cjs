const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const path = require("node:path");

const bob = createRequire(
  require.resolve("react-native-builder-bob/package.json"),
);
const glob = bob("glob");
const payload = Array.from({ length: 14 }, (_, i) => `**/../x${i}/y${i}`).join(
  "/",
);
assert.throws(
  () => glob.globSync("*", { ignore: [payload] }),
  /too many patterns/,
);
assert.deepEqual(
  glob.globSync("src/**/*.tsx", { ignore: ["**/*.test.tsx"] }).sort(),
  [
    "src/assets/alert-icon.tsx",
    "src/assets/success-icon.tsx",
    "src/components/Toast/index.tsx",
    "src/components/alert-toast.tsx",
    "src/components/success-toast.tsx",
    "src/index.tsx",
    "src/utils/alert.tsx",
    "src/utils/show.tsx",
    "src/utils/success.tsx",
  ].sort(),
);
console.log("PASS glob ignore expansion bound and ordinary ignore matching");

assert.equal(require("cross-spawn/package.json").version, "7.1.0");
const spawn = require("cross-spawn");

const input = 'quotes " & %PATH% !VAR!';
const echoed = spawn.sync(
  process.execPath,
  ["-e", "process.stdout.write(process.argv[1])", input],
  { encoding: "utf8" },
);
assert.equal(echoed.status, 0);
assert.equal(echoed.stdout, input);

// Exercise the installed Windows parser without executing cmd.exe on macOS.
// Command resolution is stubbed to isolate batch escaping from the host filesystem.
const entry = require.resolve("cross-spawn/lib/parse");
const localRequire = createRequire(entry);

const moduleStub = { exports: {} };
runInNewContext(readFileSync(entry, "utf8"), {
  module: moduleStub,
  process: { platform: "win32", env: {} },
  require: (name) => {
    if (name === "path") return path.win32;
    if (name === "./util/resolveCommand") return (parsed) => parsed.command;
    if (name === "./util/readShebang") return () => null;
    return localRequire(name);
  },
});
const parse = moduleStub.exports;
for (const command of ["npm.cmd", "tool.bat", "tool.bat. "]) {
  const parsed = parse(command, ['" & harmless & "', "%VAR%", "!VAR!"]);
  assert.equal(parsed.command, "cmd.exe");
  assert.equal(parsed.args.slice(0, 5).join(" "), "/d /e:on /v:off /s /c");
  assert.ok(parsed.args[5].includes('"" & harmless & ""'));
  assert.ok(parsed.args[5].includes("%%cd:~,%VAR%%cd:~,%"));
  for (const argument of ["x\ny", "x\ry"]) {
    assert.throws(
      () => parse(command, [argument]),
      /cannot contain line breaks/,
    );
  }
}
console.log(
  "PASS cross-spawn host argument roundtrip and Windows parser injection regressions (simulated platform)",
);
