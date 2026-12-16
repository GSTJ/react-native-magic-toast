const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { createRequire } = require("node:module");

// Resolve both major lines through their installed tooling consumers.
const consumers = ["@babel/core", "release-it"];
if (process.argv.includes("--child")) {
  const consumer = process.argv.at(-1);
  const fromConsumer = createRequire(
    require.resolve(`${consumer}/package.json`),
  );
  const semver = fromConsumer("semver");
  assert.equal(semver.satisfies("1.2.3", "^1.0.0"), true);
  assert.equal(semver.satisfies("2.0.0", "^1.0.0"), false);
  assert.equal(semver.validRange("invalid"), null);
  for (const prefix of ["v", "="]) {
    assert.equal(semver.validRange(prefix.repeat(128_000)), null);
  }
  console.log(
    `${consumer}: semver ${fromConsumer("semver/package.json").version} passes attack and valid-range controls`,
  );
} else {
  for (const consumer of consumers) {
    const result = spawnSync(
      process.execPath,
      [__filename, "--child", consumer],
      {
        encoding: "utf8",
        timeout: 2000,
      },
    );
    if (process.argv.includes("--negative")) {
      assert.equal(
        result.error?.code,
        "ETIMEDOUT",
        `${consumer}: vulnerable control must time out`,
      );
      console.log(`PASS negative control: ${consumer} exceeded 2s`);
    } else {
      assert.ifError(result.error);
      assert.equal(result.status, 0, result.stderr);
      process.stdout.write(result.stdout);
    }
  }
}
