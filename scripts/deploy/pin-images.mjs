#!/usr/bin/env node
// Rewrites `image:` lines tagged `# pin:<target>` to the given references.
// Usage: node scripts/deploy/pin-images.mjs deploy/compose.yaml api=ghcr.io/x/y@sha256:...
import { readFileSync, writeFileSync } from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";

const IMMUTABLE = /^ghcr\.io\/[a-z0-9._/-]+@sha256:[a-f0-9]{64}$/;

export function pinImages(text, pins) {
  const unused = new Set(Object.keys(pins));
  const output = text.replace(
    /^(\s*image:\s*)\S+(\s*#\s*pin:([a-z0-9-]+))\s*$/gm,
    (line, prefix, marker, target) => {
      if (!(target in pins)) return line;
      unused.delete(target);
      return `${prefix}${pins[target]}${marker}`;
    },
  );
  if (unused.size > 0) throw new Error(`No pin marker for: ${[...unused].join(", ")}`);
  return output;
}

export function parsePins(argumentsList) {
  const pins = {};
  for (const argument of argumentsList) {
    const [target, reference] = argument.split(/=(.*)/s);
    if (!target || !reference || !IMMUTABLE.test(reference)) {
      throw new Error(`Expected <target>=ghcr.io/...@sha256:<digest>, got ${argument}`);
    }
    pins[target] = reference;
  }
  return pins;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [file, ...rest] = process.argv.slice(2);
  try {
    if (!file || rest.length === 0)
      throw new Error("Usage: pin-images.mjs <compose.yaml> <target>=<ref>...");
    writeFileSync(file, pinImages(readFileSync(file, "utf8"), parsePins(rest)));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
