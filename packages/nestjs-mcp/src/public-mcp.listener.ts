import { once } from "node:events";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from "@nestjs/common";
import express, { type ErrorRequestHandler } from "express";

import { McpRequestHandler } from "./mcp-request.handler.js";
import { MCP_MODULE_OPTIONS, type McpModuleOptions } from "./mcp.options.js";

const SHUTDOWN_GRACE_MS = 5_000;

/**
 * Serves `/mcp`, and nothing else, on a separate port for the public reverse
 * proxy. Health, metrics and the REST API stay on the tailnet listener even if
 * the proxy's path rule is wrong.
 */
@Injectable()
export class PublicMcpListener implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(PublicMcpListener.name);
  private server: Server | undefined;

  constructor(
    @Inject(MCP_MODULE_OPTIONS) private readonly options: McpModuleOptions,
    @Inject(McpRequestHandler) private readonly handler: McpRequestHandler,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const listener = this.options.publicListener;
    if (!listener) return;

    const app = express();
    app.disable("x-powered-by");
    app.use(express.json({ limit: "1mb" }));
    app.all("/mcp", (request, response) => {
      this.handler.handle(request, response, "public").catch(() => {
        this.logger.error("Public MCP request failed");
        if (!response.headersSent) response.status(500).json({ error: "Internal server error" });
      });
    });
    app.use((_request, response) => {
      response.status(404).json({ error: "Not found" });
    });
    const rejectMalformed: ErrorRequestHandler = (_error, _request, response, _next) => {
      if (response.headersSent) return;
      response.status(400).json({ error: "Malformed request" });
    };
    app.use(rejectMalformed);

    const server = createServer(app);
    server.listen(listener.port, listener.host);
    await once(server, "listening");
    this.server = server;
    this.logger.log(`Public MCP listener on port ${this.address()?.port ?? listener.port}`);
  }

  async onApplicationShutdown(): Promise<void> {
    const server = this.server;
    if (!server) return;
    this.server = undefined;
    const closed = once(server, "close");
    server.close();
    // Let in-flight requests finish; force the rest closed if they hang.
    server.closeIdleConnections();
    const timer = setTimeout(() => server.closeAllConnections(), SHUTDOWN_GRACE_MS);
    timer.unref();
    try {
      await closed;
    } finally {
      clearTimeout(timer);
    }
  }

  /** The bound address, or undefined when the public listener is disabled. */
  address(): AddressInfo | undefined {
    // SAFETY: The server only ever listens on a TCP port, never a pipe or socket path.
    return (this.server?.address() ?? undefined) as AddressInfo | undefined;
  }
}
