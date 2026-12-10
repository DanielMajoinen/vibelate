import { All, Controller, Inject, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";

import { McpRequestHandler } from "./mcp-request.handler.js";

/** Stateless streamable-HTTP MCP endpoint on the main (tailnet) listener. */
@Controller("mcp")
export class McpController {
  constructor(@Inject(McpRequestHandler) private readonly handler: McpRequestHandler) {}

  @All()
  async handle(@Req() request: Request, @Res() response: Response): Promise<void> {
    await this.handler.handle(request, response, "tailnet");
  }
}
