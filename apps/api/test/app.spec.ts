import "reflect-metadata";

import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AppModule } from "../src/app.module.js";
import { InMemoryItemsRepository } from "../src/items/in-memory-items.repository.js";
import { ItemsRepository } from "../src/items/items.repository.js";

// Exercises the composed HTTP surface without external services.
describe("API", () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ItemsRepository)
      .useClass(InMemoryItemsRepository)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.listen(0, "127.0.0.1");
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
  });

  it("reports liveness", async () => {
    const response = await fetch(`${baseUrl}/health/live`);
    expect(response.status).toBe(200);
  });

  it("creates and lists items", async () => {
    const created = await fetch(`${baseUrl}/api/items`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "from test" }),
    });
    expect(created.status).toBe(201);

    const invalid = await fetch(`${baseUrl}/api/items`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "" }),
    });
    expect(invalid.status).toBe(400);

    const listed = await fetch(`${baseUrl}/api/items`);
    expect(await listed.json()).toMatchObject({ items: [{ name: "from test" }] });
  });

  it("refuses changes from another website but allows reads", async () => {
    const headers = {
      origin: "https://evil.example",
      "content-type": "application/x-www-form-urlencoded",
    };
    const post = (path: string) =>
      fetch(`${baseUrl}${path}`, { method: "POST", headers, body: "name=Planted" });

    expect((await post("/api/items")).status).toBe(403);
    // Express matches paths whatever their case, so the guard has to as well.
    expect((await post("/API/items")).status).toBe(403);
    expect((await fetch(`${baseUrl}/api/items`, { headers })).status).toBe(200);
  });

  it("shuts down promptly while a browser holds the event stream open", async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ItemsRepository)
      .useClass(InMemoryItemsRepository)
      .compile();
    const streaming = moduleRef.createNestApplication({ logger: false });
    await streaming.listen(0, "127.0.0.1");
    const stream = await fetch(`${await streaming.getUrl()}/api/events`);
    expect(stream.status).toBe(200);

    // Hangs until the test times out if the HTTP server closes before the streams do.
    await streaming.close();
    expect(await stream.text()).toBe("");
  });
  // >>> module:mcp

  const localToken = "replace-me-local-development-token";

  interface RpcParams {
    name?: string;
    arguments?: { name: string; extra: string[] };
  }

  const rpc = (method: string, params: RpcParams, token?: string) => {
    const headers = new Headers({
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    });
    if (token) headers.set("authorization", `Bearer ${token}`);
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
    return fetch(`${baseUrl}/mcp`, { method: "POST", headers, body });
  };

  it("requires a bearer token for MCP and serves tools to authorised callers", async () => {
    expect((await rpc("tools/list", {})).status).toBe(401);
    const response = await rpc("tools/list", {}, localToken);
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.result.tools.map((tool: { name: string }) => tool.name)).toEqual([
      "list_items",
      "create_item",
    ]);
  });

  it("leaves MCP to check origins against its own list", async () => {
    const response = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    expect(await response.json()).toEqual({ error: "Origin not allowed" });
  });

  it("refuses very large tool input before validating it", async () => {
    const oversized = { name: "Flood", extra: Array.from({ length: 10_001 }, () => "a") };
    const response = await rpc(
      "tools/call",
      { name: "create_item", arguments: oversized },
      localToken,
    );
    const { result } = await response.json();
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("more than the maximum of 10000 elements");
  });
  // <<< module:mcp
});
