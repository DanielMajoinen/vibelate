import assert from "node:assert/strict";
import { test } from "node:test";

import { parsePins, pinImages } from "./pin-images.mjs";

const digest = `sha256:${"a".repeat(64)}`;

test("rewrites only marked image lines", () => {
  const compose = [
    "  api:",
    "    image: ghcr.io/o/app-api:unreleased # pin:api",
    "  db:",
    "    image: postgres:18",
  ].join("\n");
  const result = pinImages(compose, { api: `ghcr.io/o/app-api@${digest}` });
  assert.match(result, new RegExp(`image: ghcr.io/o/app-api@${digest} # pin:api`));
  assert.match(result, /image: postgres:18/);
});

test("fails when a pin has no marker", () => {
  assert.throws(() => pinImages("image: x # pin:api", { web: "y" }), /web/);
});

test("accepts only immutable GHCR references", () => {
  assert.deepEqual(parsePins([`api=ghcr.io/o/a@${digest}`]), { api: `ghcr.io/o/a@${digest}` });
  assert.throws(() => parsePins(["api=ghcr.io/o/a:latest"]));
});
