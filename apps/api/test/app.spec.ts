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

  it("requires a bearer token for MCP and serves tools to authorised callers", async () => {
    interface JsonRpcRequest {
      jsonrpc: "2.0";
      id: number;
      method: string;
      params: Record<string, string>;
    }
    const call = (body: JsonRpcRequest, token?: string) => {
      const headers = new Headers({
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      });
      if (token) headers.set("authorization", `Bearer ${token}`);
      return fetch(`${baseUrl}/mcp`, { method: "POST", headers, body: JSON.stringify(body) });
    };
    const list: JsonRpcRequest = { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} };

    expect((await call(list)).status).toBe(401);
    const response = await call(list, "replace-me-local-development-token");
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.result.tools.map((tool: { name: string }) => tool.name)).toEqual([
      "list_items",
      "create_item",
    ]);
  });
  // <<< module:mcp
});
