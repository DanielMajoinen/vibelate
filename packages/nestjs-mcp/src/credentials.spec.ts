import { describe, expect, it } from "vitest";

import { authenticate, isPlaceholderToken, mcpCredentialsSchema } from "./credentials.js";

const reader = { token: "r".repeat(32), subject: "reader", scopes: ["read"], public: false };
const writer = {
  token: "w".repeat(32),
  subject: "writer",
  scopes: ["read", "write"],
  public: false,
};

describe("MCP credentials", () => {
  it("parses a JSON credential list, tailnet-only unless marked public", () => {
    const { public: _omitted, ...unmarked } = reader;
    const remote = { ...reader, token: "p".repeat(32), public: true };
    expect(mcpCredentialsSchema.parse(JSON.stringify([unmarked, remote]))).toEqual([
      reader,
      remote,
    ]);
  });

  it("rejects malformed, short or duplicate tokens", () => {
    expect(mcpCredentialsSchema.safeParse("not json").success).toBe(false);
    expect(
      mcpCredentialsSchema.safeParse(JSON.stringify([{ ...reader, token: "short" }])).success,
    ).toBe(false);
    expect(mcpCredentialsSchema.safeParse(JSON.stringify([reader, reader])).success).toBe(false);
  });

  it("identifies the caller from a bearer header", () => {
    expect(authenticate(`Bearer ${writer.token}`, [reader, writer])).toBe(writer);
    expect(authenticate(`Bearer ${"x".repeat(32)}`, [reader, writer])).toBeUndefined();
    expect(authenticate(undefined, [reader])).toBeUndefined();
    expect(authenticate(reader.token, [reader])).toBeUndefined();
  });

  it("flags placeholder tokens", () => {
    expect(isPlaceholderToken("replace-me-local-development-token")).toBe(true);
    expect(isPlaceholderToken(reader.token)).toBe(false);
  });
});
