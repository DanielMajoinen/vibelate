#!/usr/bin/env node
// Turns a copy of this template into a project: names it, keeps the chosen
// modules and deletes the rest. Run once, right after "Use this template".
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import process from "node:process";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const manifestPath = fileURLToPath(new URL("./modules.json", import.meta.url));
export const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
export const moduleNames = Object.keys(manifest.modules);

const SKIPPED_DIRECTORIES = new Set([".git", "node_modules", "dist", "coverage", ".pnpm-store"]);
const SKIPPED_FILES = new Set(["pnpm-lock.yaml"]);
const BINARY_EXTENSIONS = /\.(png|jpe?g|gif|ico|webp|woff2?|ttf|zip|gz)$/i;
const MARKER = /(>>>|<<<)\s+(template|!?module:[a-z-]+)/;
const SLUG = /^[a-z][a-z0-9-]*[a-z0-9]$/;
export const RECORD_FILE = ".template.json";

export function parseArguments(argv) {
  const options = { install: true, dryRun: false, yes: false };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    const value = () => {
      const next = argv[index + 1];
      if (next === undefined || next.startsWith("--")) throw new Error(`${argument} needs a value`);
      index += 1;
      return next;
    };
    if (argument === "--name") options.name = value();
    else if (argument === "--title") options.title = value();
    else if (argument === "--modules") options.modules = splitList(value());
    else if (argument === "--root") options.root = value();
    else if (argument === "--no-install") options.install = false;
    else if (argument === "--dry-run") options.dryRun = true;
    else if (argument === "--yes" || argument === "-y") options.yes = true;
    else if (argument === "--help" || argument === "-h") options.help = true;
    else throw new Error(`Unknown argument ${argument}`);
  }
  for (const name of options.modules ?? []) {
    if (!moduleNames.includes(name)) throw new Error(`Unknown module "${name}"`);
  }
  if (options.name !== undefined && !SLUG.test(options.name)) {
    throw new Error("--name must be lowercase kebab-case, for example my-app");
  }
  return options;
}

function splitList(value) {
  if (value === "none" || value === "") return [];
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export function titleFromSlug(slug) {
  return slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/**
 * Strips module marker blocks from one file's text.
 * Kept module blocks lose only their marker lines; dropped ones disappear.
 * Inverse blocks (`!module:x`) are stored commented out and are uncommented
 * when module x is dropped, so the unpruned template always compiles.
 */
export function applyMarkers(text, selected, file = "<text>") {
  const lines = text.split("\n");
  const output = [];
  const stack = [];
  lines.forEach((line, index) => {
    const match = MARKER.exec(line);
    if (match) {
      const [, direction, label] = match;
      if (label !== "template") {
        const name = label.replace(/^!?module:/, "");
        if (!moduleNames.includes(name)) {
          throw new Error(`${file}:${index + 1}: unknown module "${name}"`);
        }
      }
      if (direction === ">>>") {
        stack.push(label);
      } else {
        const open = stack.pop();
        if (open !== label) {
          throw new Error(`${file}:${index + 1}: "<<< ${label}" closes "${open ?? "nothing"}"`);
        }
      }
      return;
    }
    let keep = true;
    let uncomment = false;
    for (const label of stack) {
      if (label === "template") keep = false;
      else if (label.startsWith("!")) {
        if (selected.has(label.slice("!module:".length))) keep = false;
        else uncomment = true;
      } else if (!selected.has(label.slice("module:".length))) keep = false;
    }
    if (!keep) return;
    output.push(uncomment ? line.replace(/^(\s*)(\/\/|#) ?/, "$1") : line);
  });
  if (stack.length > 0) throw new Error(`${file}: unclosed block "${stack.at(-1)}"`);
  return output.join("\n");
}

export function rename(text, names) {
  const { slug, title, snake } = manifest.names;
  return text
    .replaceAll(slug, names.slug)
    .replaceAll(title, names.title)
    .replaceAll(snake, names.snake);
}

function* textFiles(root, directory = root) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (SKIPPED_DIRECTORIES.has(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) yield* textFiles(root, path);
    else if (entry.isFile() && !SKIPPED_FILES.has(entry.name) && !BINARY_EXTENSIONS.test(path)) {
      yield path;
    }
  }
}

export function initialise(root, options) {
  const selected = new Set(options.modules);
  const dropped = moduleNames.filter((name) => !selected.has(name));
  const names = {
    slug: options.name,
    title: options.title ?? titleFromSlug(options.name),
    snake: options.name.replaceAll("-", "_"),
  };
  const log = [];

  const removals = [
    ...dropped.flatMap((name) => manifest.modules[name].paths),
    ...manifest.template.paths,
  ];
  for (const path of removals) {
    if (!existsSync(join(root, path))) continue;
    log.push(`delete ${path}`);
    if (!options.dryRun) rmSync(join(root, path), { recursive: true, force: true });
  }

  for (const name of dropped) {
    for (const [file, packages] of Object.entries(manifest.modules[name].dependencies)) {
      const path = join(root, file);
      if (!existsSync(path)) continue;
      const pkg = JSON.parse(readFileSync(path, "utf8"));
      for (const field of ["dependencies", "devDependencies", "peerDependencies"]) {
        for (const dependency of packages) {
          if (pkg[field]?.[dependency] === undefined) continue;
          delete pkg[field][dependency];
          log.push(`remove ${dependency} from ${file}`);
        }
      }
      if (!options.dryRun) writeFileSync(path, `${JSON.stringify(pkg, null, 2)}\n`);
    }
  }

  for (const path of textFiles(root)) {
    if (options.dryRun && removals.some((removed) => relative(root, path).startsWith(removed))) {
      continue;
    }
    const original = readFileSync(path, "utf8");
    const updated = rename(applyMarkers(original, selected, relative(root, path)), names);
    if (updated !== original && !options.dryRun) writeFileSync(path, updated);
  }

  // Lets `pnpm template:update` replay init on newer template commits later.
  const record = {
    repository: manifest.template.repository,
    name: names.slug,
    title: names.title,
    modules: [...selected],
  };
  log.push(`write ${RECORD_FILE}`);
  if (!options.dryRun) {
    writeFileSync(join(root, RECORD_FILE), `${JSON.stringify(record, null, 2)}\n`);
  }

  return { names, selected: [...selected], dropped, log };
}

async function prompt(options, root) {
  const readline = createInterface({ input: process.stdin, output: process.stdout });
  try {
    if (!options.name) {
      const fallback = SLUG.test(basename(root)) ? basename(root) : undefined;
      const answer = await readline.question(
        `Project name (kebab-case)${fallback ? ` [${fallback}]` : ""}: `,
      );
      options.name = answer.trim() || fallback;
      if (!options.name || !SLUG.test(options.name))
        throw new Error("A kebab-case name is required");
    }
    if (!options.modules) {
      options.modules = [];
      for (const name of moduleNames) {
        const { summary, default: enabled } = manifest.modules[name];
        const answer = await readline.question(
          `Include ${name}? ${summary} [${enabled ? "Y/n" : "y/N"}]: `,
        );
        const normalised = answer.trim().toLowerCase();
        if (normalised === "" ? enabled : normalised.startsWith("y")) options.modules.push(name);
      }
    }
  } finally {
    readline.close();
  }
}

function usage() {
  return [
    "Usage: pnpm template:init [--name my-app] [--title 'My App'] [--modules a,b|none] [--yes] [--dry-run] [--no-install]",
    "",
    "Modules:",
    ...moduleNames.map((name) => `  ${name.padEnd(15)} ${manifest.modules[name].summary}`),
  ].join("\n");
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    console.log(usage());
    return;
  }
  const root = options.root ?? process.cwd();
  if (!existsSync(join(root, "scripts/template/modules.json")) || !statSync(root).isDirectory()) {
    throw new Error("Run from the root of an uninitialised template copy");
  }
  if (options.yes) {
    options.name ??= basename(root);
    options.modules ??= moduleNames.filter((name) => manifest.modules[name].default);
    if (!SLUG.test(options.name))
      throw new Error("Pass --name: the directory name is not kebab-case");
  } else {
    await prompt(options, root);
  }

  const result = initialise(root, options);
  for (const line of result.log) console.log(`  ${line}`);
  console.log(
    `\n${options.dryRun ? "Would initialise" : "Initialised"} ${result.names.slug} with: ${result.selected.join(", ") || "core only"}`,
  );
  if (options.dryRun) return;
  if (options.install) {
    const install = spawnSync("pnpm", ["install", "--no-frozen-lockfile"], {
      cwd: root,
      stdio: "inherit",
    });
    if (install.status !== 0) throw new Error("pnpm install failed; run it manually");
    spawnSync("pnpm", ["format"], { cwd: root, stdio: "inherit" });
  }
  console.log("\nNext: review the diff, run `pnpm check`, then commit.");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
