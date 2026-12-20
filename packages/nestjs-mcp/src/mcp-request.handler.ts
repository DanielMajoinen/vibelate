import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { Inject, Injectable, Logger } from "@nestjs/common";
import type { Request, Response } from "express";

import { authenticate } from "./credentials.js";
import { MCP_MODULE_OPTIONS, type McpModuleOptions } from "./mcp.options.js";

/** Which listener a request arrived on: the tailnet API port or the public MCP port. */
export type McpAudience = "tailnet" | "public";

/** Authenticates one MCP request and serves it with a fresh, caller-scoped server. */
@Injectable()
export class McpRequestHandler {
  private readonly logger = new Logger(McpRequestHandler.name);

  constructor(@Inject(MCP_MODULE_OPTIONS) private readonly options: McpModuleOptions) {}

  async handle(request: Request, response: Response, audience: McpAudience): Promise<void> {
    const origin = request.get("origin");
    if (origin && !(this.options.allowedOrigins ?? []).includes(origin)) {
      response.status(403).json({ error: "Origin not allowed" });
      return;
    }
    const caller = authenticate(request.get("authorization"), this.options.credentials);
    // A tailnet-only token gets the same answer as a wrong one on the public port.
    if (!caller || (audience === "public" && !caller.public)) {
      response.setHeader("WWW-Authenticate", "Bearer");
      response.status(401).json({ error: "Authentication required" });
      return;
    }
    if (request.method !== "POST") {
      response.setHeader("Allow", "POST");
      response.status(405).json({ error: "Method not allowed" });
      return;
    }
    let server: McpServer | undefined;
    try {
      server = this.options.createServer(caller);
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      });
      await server.connect(transport);
      await transport.handleRequest(request, response, request.body);
    } catch {
      this.logger.error(`MCP request failed (${audience}, ${caller.subject})`);
      if (!response.headersSent) response.status(500).json({ error: "MCP request failed" });
    } finally {
      try {
        await server?.close();
      } catch {
        this.logger.warn(`MCP server cleanup failed (${audience}, ${caller.subject})`);
      }
    }
  }
}
