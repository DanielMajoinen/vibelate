#!/usr/bin/env node
// Fails when a Markdown file links to a relative path that does not exist,
// for example a doc belonging to a module that init removed.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import process from "node:process";

const root = process.argv[2] ?? process.cwd();
const broken = [];

function* markdownFiles(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (["node_modules", ".git", "dist"].includes(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) yield* markdownFiles(path);
    else if (entry.name.endsWith(".md")) yield path;
  }
}

for (const file of markdownFiles(root)) {
  const text = readFileSync(file, "utf8");
  for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(https?:|mailto:|#)/.test(target)) continue;
    const path = target.split("#")[0];
    if (path && !existsSync(join(dirname(file), path))) {
      broken.push(`${relative(root, file)} -> ${target}`);
    }
  }
}

if (broken.length > 0) {
  console.error(`Broken links:\n${broken.join("\n")}`);
  process.exitCode = 1;
}
