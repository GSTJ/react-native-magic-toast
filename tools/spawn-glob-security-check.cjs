const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { mkdtempSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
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

// glob 7 has no fixed release for GHSA-c6wh-w8c3-cv3g, so every glob 7
// consumer must resolve the adapter over the patched glob 14.
for (const consumer of [
  "jest-config",
  "jest-runtime",
  "@jest/reporters",
  "test-exclude",
  "rimraf",
  "react-native",
]) {
  const fromConsumer = createRequire(
    require.resolve(`${consumer}/package.json`),
  );
  assert.equal(
    fromConsumer("glob/package.json").name,
    "@magic-toast/glob-compat",
    consumer,
  );
  const fromAdapter = createRequire(fromConsumer.resolve("glob"));
  assert.equal(fromAdapter("glob/package.json").version, "14.0.6");
}
const legacyGlob = require("glob");

const braces = mkdtempSync(path.join(tmpdir(), "toast-glob-{a,b}-"));
for (const file of ["b.js", "a.js", "skip.log"]) {
  writeFileSync(path.join(braces, file), "");
}
// An absolute ignore must survive braces in cwd.
const options = { cwd: braces, root: braces, ignore: "/skip.log" };
assert.deepEqual(legacyGlob.sync("*", options), ["a.js", "b.js"]);
assert.deepEqual(legacyGlob.sync("*.css", { cwd: braces, nonull: true }), [
  "*.css",
]);
legacyGlob("*", options, (error, files) => {
  rmSync(braces, { recursive: true, force: true });
  assert.ifError(error);
  assert.deepEqual(files, ["a.js", "b.js"]);
  console.log("PASS glob 7 callback API keeps absolute ignores");
});
assert.equal(legacyGlob.hasMagic("a{b,c}"), true);
assert.equal(legacyGlob.hasMagic("plain.js"), false);
// Babel's default interop, as used by Jest, must still reach the callable.
assert.equal(legacyGlob.__esModule, undefined);
console.log("PASS glob 7 consumers use the adapter over patched glob 14");

assert.equal(require("cross-spawn/package.json").version, "7.1.2");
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
for (const command of ["npm.cmd", "tool.bat", "tool.bat. ", '"tool.bat"']) {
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
