import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, test } from "node:test";

import { findStartingCommit, isIgnored, mergeTrees, parseArguments } from "./update.mjs";

const scratch = [];

function directory(files) {
  const root = mkdtempSync(join(tmpdir(), "template-update-test-"));
  scratch.push(root);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

function read(root, path) {
  return existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : null;
}

afterEach(() => {
  for (const root of scratch.splice(0)) rmSync(root, { recursive: true, force: true });
});

test("applies template changes to files the project has not touched", () => {
  const base = directory({ "a.txt": "one\n", "gone.txt": "old\n" });
  const target = directory({ "a.txt": "two\n", "new.txt": "fresh\n" });
  const project = directory({ "a.txt": "one\n", "gone.txt": "old\n", "own.txt": "mine\n" });

  const result = mergeTrees({ base, target, project });

  assert.deepEqual(result.updated, ["a.txt"]);
  assert.deepEqual(result.added, ["new.txt"]);
  assert.deepEqual(result.deleted, ["gone.txt"]);
  assert.equal(read(project, "a.txt"), "two\n");
  assert.equal(read(project, "new.txt"), "fresh\n");
  assert.equal(read(project, "gone.txt"), null);
  assert.equal(read(project, "own.txt"), "mine\n");
});

test("merges template changes around the project's own edits", () => {
  const base = directory({ "a.ts": "import x;\n\nshared();\n\nexample();\n" });
  const target = directory({ "a.ts": "import x;\n\nshared(fixed);\n\nexample();\n" });
  const project = directory({ "a.ts": "import x;\n\nshared();\n\ngarden();\n" });

  const result = mergeTrees({ base, target, project });

  assert.deepEqual(result.merged, ["a.ts"]);
  assert.equal(read(project, "a.ts"), "import x;\n\nshared(fixed);\n\ngarden();\n");
});

test("writes conflict markers where both sides changed the same lines", () => {
  const base = directory({ "a.ts": "value = 1;\n" });
  const target = directory({ "a.ts": "value = 2;\n" });
  const project = directory({ "a.ts": "value = 3;\n" });

  const result = mergeTrees({ base, target, project });

  assert.deepEqual(result.conflicts, ["a.ts"]);
  assert.match(
    read(project, "a.ts"),
    /<{7} project\nvalue = 3;\n={7}\nvalue = 2;\n>{7} template now/,
  );
});

test("leaves alone files the project removed or changed against the template", () => {
  const base = directory({ "items.ts": "example\n", "edited.ts": "a\n" });
  const target = directory({ "items.ts": "example v2\n" });
  const project = directory({ "edited.ts": "b\n" });

  const result = mergeTrees({ base, target, project });

  assert.equal(result.skipped.length, 2);
  assert.equal(read(project, "items.ts"), null);
  assert.equal(read(project, "edited.ts"), "b\n");
});

test("skips the record, the lockfile and ignored paths, and writes nothing on a dry run", () => {
  const base = directory({ "pnpm-lock.yaml": "a", "docs/x.md": "a", "a.txt": "a" });
  const target = directory({ "pnpm-lock.yaml": "b", "docs/x.md": "b", "a.txt": "b" });
  const project = directory({ "pnpm-lock.yaml": "a", "docs/x.md": "a", "a.txt": "a" });

  const dry = mergeTrees({ base, target, project, ignore: ["docs/"], dryRun: true });
  assert.deepEqual(dry.updated, ["a.txt"]);
  assert.equal(read(project, "a.txt"), "a");

  mergeTrees({ base, target, project, ignore: ["docs/"] });
  assert.equal(read(project, "pnpm-lock.yaml"), "a");
  assert.equal(read(project, "docs/x.md"), "a");
  assert.equal(read(project, "a.txt"), "b");
  assert.equal(isIgnored(".template.json", []), true);
  assert.equal(isIgnored("docs/x.md", ["docs/x.md"]), true);
});

test("finds the template commit a project was generated from", () => {
  const git = (cwd, ...args) => {
    const child = spawnSync("git", args, { cwd, encoding: "utf8" });
    assert.equal(child.status, 0, child.stderr);
    return child.stdout.trim();
  };
  const identity = ["-c", "user.name=test", "-c", "user.email=test@example.com"];
  const template = directory({ "a.txt": "one\n" });
  git(template, "init", "--quiet");
  git(template, "add", ".");
  git(template, ...identity, "commit", "--quiet", "-m", "first");
  const first = git(template, "rev-parse", "HEAD");
  writeFileSync(join(template, "a.txt"), "two\n");
  git(template, ...identity, "commit", "--quiet", "-am", "second");

  const project = directory({ "a.txt": "one\n" });
  git(project, "init", "--quiet");
  git(project, "add", ".");
  git(project, ...identity, "commit", "--quiet", "-m", "Initial commit");

  assert.equal(findStartingCommit(project, template), first);
});

test("parses arguments", () => {
  assert.deepEqual(parseArguments(["--to", "main", "--dry-run"]), {
    install: true,
    dryRun: true,
    allowDirty: false,
    to: "main",
  });
  assert.throws(() => parseArguments(["--nope"]), /Unknown argument/);
});
