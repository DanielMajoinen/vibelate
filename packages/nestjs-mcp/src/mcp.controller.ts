import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { All, Controller, Inject, Logger, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";

import { authenticate } from "./credentials.js";
import { MCP_MODULE_OPTIONS, type McpModuleOptions } from "./mcp.options.js";

/** Stateless streamable-HTTP MCP endpoint guarded by bearer tokens. */
@Controller("mcp")
export class McpController {
  private readonly logger = new Logger(McpController.name);

  constructor(@Inject(MCP_MODULE_OPTIONS) private readonly options: McpModuleOptions) {}

  @All()
  async handle(@Req() request: Request, @Res() response: Response): Promise<void> {
    const origin = request.get("origin");
    if (origin && !(this.options.allowedOrigins ?? []).includes(origin)) {
      response.status(403).json({ error: "Origin not allowed" });
      return;
    }
    const caller = authenticate(request.get("authorization"), this.options.credentials);
    if (!caller) {
      response.setHeader("WWW-Authenticate", "Bearer");
      response.status(401).json({ error: "Authentication required" });
      return;
    }
    if (request.method !== "POST") {
      response.setHeader("Allow", "POST");
      response.status(405).json({ error: "Method not allowed" });
      return;
    }
    const server = this.options.createServer(caller);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(request, response, request.body);
    } catch {
      this.logger.error("MCP request failed");
      if (!response.headersSent) response.status(500).json({ error: "MCP request failed" });
    } finally {
      await server.close();
    }
  }
}
