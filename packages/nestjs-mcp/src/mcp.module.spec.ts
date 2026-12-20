import "reflect-metadata";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type McpCredential, McpModule, PublicMcpListener } from "./index.js";

const tailnet: McpCredential = {
  token: "t".repeat(32),
  subject: "tailnet",
  scopes: ["read"],
  public: false,
};
const remote: McpCredential = {
  token: "p".repeat(32),
  subject: "claude",
  scopes: ["read"],
  public: true,
};

const toolsList = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} });

function call(url: string, token?: string): Promise<Response> {
  const headers = new Headers({
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
  });
  if (token) headers.set("authorization", `Bearer ${token}`);
  return fetch(url, { method: "POST", headers, body: toolsList });
}

describe("McpModule", () => {
  let app: INestApplication;
  let tailnetUrl: string;
  let publicUrl: string;
  let closed = false;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        McpModule.forRoot({
          credentials: [tailnet, remote],
          createServer: () => new McpServer({ name: "test", version: "0.0.0" }),
          publicListener: { port: 0, host: "127.0.0.1" },
        }),
      ],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.listen(0, "127.0.0.1");
    tailnetUrl = await app.getUrl();
    const address = app.get(PublicMcpListener).address();
    if (!address) throw new Error("Public listener did not start");
    publicUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    if (!closed) await app?.close();
  });

  it("accepts every credential on the tailnet listener", async () => {
    expect((await call(`${tailnetUrl}/mcp`)).status).toBe(401);
    expect((await call(`${tailnetUrl}/mcp`, tailnet.token)).status).toBe(200);
    expect((await call(`${tailnetUrl}/mcp`, remote.token)).status).toBe(200);
  });

  it("accepts only public credentials on the public listener", async () => {
    expect((await call(`${publicUrl}/mcp`)).status).toBe(401);
    expect((await call(`${publicUrl}/mcp`, tailnet.token)).status).toBe(401);
    expect((await call(`${publicUrl}/mcp`, remote.token)).status).toBe(200);
  });

  it("serves nothing but /mcp on the public listener", async () => {
    expect((await fetch(`${publicUrl}/health/live`)).status).toBe(404);
    expect((await call(`${publicUrl}/mcp/other`, remote.token)).status).toBe(404);
    const malformed = await fetch(`${publicUrl}/mcp`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${remote.token}` },
      body: "{",
    });
    expect(malformed.status).toBe(400);
  });

  it("closes the public listener with the application", async () => {
    const listener = app.get(PublicMcpListener);
    await app.close();
    closed = true;
    expect(listener.address()).toBeUndefined();
    await expect(fetch(`${publicUrl}/mcp`)).rejects.toThrow();
  });
});

async function start(
  createServer: () => McpServer,
): Promise<{ app: INestApplication; publicUrl: string }> {
  const moduleRef = await Test.createTestingModule({
    imports: [
      McpModule.forRoot({
        credentials: [remote],
        createServer,
        publicListener: { port: 0, host: "127.0.0.1" },
      }),
    ],
  }).compile();
  const app = moduleRef.createNestApplication({ logger: false });
  await app.listen(0, "127.0.0.1");
  const address = app.get(PublicMcpListener).address();
  if (!address) throw new Error("Public listener did not start");
  return { app, publicUrl: `http://127.0.0.1:${address.port}` };
}

describe("McpModule failure handling", () => {
  it("answers 500 when createServer throws", async () => {
    const { app, publicUrl } = await start(() => {
      throw new Error("boom");
    });
    try {
      const response = await call(`${publicUrl}/mcp`, remote.token);
      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({ error: "MCP request failed" });
    } finally {
      await app.close();
    }
  });

  it("does not leak an unhandled rejection when closing the server fails", async () => {
    const unhandled: Error[] = [];
    const onUnhandled = (error: Error): void => {
      unhandled.push(error);
    };
    process.on("unhandledRejection", onUnhandled);
    const { app, publicUrl } = await start(() => {
      const server = new McpServer({ name: "test", version: "0.0.0" });
      server.close = () => Promise.reject(new Error("close failed"));
      return server;
    });
    try {
      expect((await call(`${publicUrl}/mcp`, remote.token)).status).toBe(200);
      await new Promise((resolve) => setImmediate(resolve));
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
      await app.close();
    }
  });

  it("drains an in-flight request on shutdown", async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let started: () => void = () => undefined;
    const running = new Promise<void>((resolve) => {
      started = resolve;
    });
    const { app, publicUrl } = await start(() => {
      const server = new McpServer({ name: "test", version: "0.0.0" });
      server.registerTool("slow", { description: "Waits for the gate" }, async () => {
        started();
        await gate;
        return { content: [{ type: "text", text: "done" }] };
      });
      return server;
    });
    const pending = fetch(`${publicUrl}/mcp`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        authorization: `Bearer ${remote.token}`,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "slow", arguments: {} },
      }),
    });
    await running;
    let shutDown = false;
    const closing = app.close().then(() => {
      shutDown = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(shutDown).toBe(false);
    release();
    const response = await pending;
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("done");
    await closing;
    expect(shutDown).toBe(true);
  });
});
