import assert from "node:assert/strict";
import { test } from "node:test";

import { applyMarkers, parseArguments, rename, titleFromSlug } from "./init.mjs";

const source = [
  "keep",
  "// >>> module:database",
  "database only",
  "// <<< module:database",
  "// >>> !module:database",
  "// without database",
  "// <<< !module:database",
  "# >>> template",
  "template only",
  "# <<< template",
  "end",
].join("\n");

test("keeps selected blocks without their markers", () => {
  assert.equal(applyMarkers(source, new Set(["database"])), "keep\ndatabase only\nend");
});

test("drops unselected blocks and uncomments their inverse", () => {
  assert.equal(applyMarkers(source, new Set()), "keep\nwithout database\nend");
});

test("requires inverse blocks to drop when any nested module is kept", () => {
  const nested = [
    "# >>> !module:database",
    "# >>> module:mcp",
    "#   both",
    "# <<< module:mcp",
    "# <<< !module:database",
  ].join("\n");
  assert.equal(applyMarkers(nested, new Set(["mcp"])), "  both");
  assert.equal(applyMarkers(nested, new Set(["database", "mcp"])), "");
  assert.equal(applyMarkers(nested, new Set()), "");
});

test("rejects unknown modules and mismatched blocks", () => {
  assert.throws(() => applyMarkers("// >>> module:nope\n// <<< module:nope", new Set()), /unknown/);
  assert.throws(() => applyMarkers("// >>> module:mcp\n", new Set()), /unclosed/);
  assert.throws(
    () => applyMarkers("// >>> module:mcp\n// <<< module:database", new Set()),
    /closes/,
  );
});

test("renames every form of the project name", () => {
  assert.equal(
    rename("app-template App Template app_template", {
      slug: "pool-log",
      title: "Pool Log",
      snake: "pool_log",
    }),
    "pool-log Pool Log pool_log",
  );
  assert.equal(titleFromSlug("pool-log"), "Pool Log");
});

test("parses arguments and validates names and modules", () => {
  assert.deepEqual(parseArguments(["--name", "pool-log", "--modules", "database,mcp", "--yes"]), {
    install: true,
    dryRun: false,
    yes: true,
    name: "pool-log",
    modules: ["database", "mcp"],
  });
  assert.deepEqual(parseArguments(["--modules", "none"]).modules, []);
  assert.throws(() => parseArguments(["--name", "Pool Log"]), /kebab/);
  assert.throws(() => parseArguments(["--modules", "database,nope"]), /Unknown module/);
});
