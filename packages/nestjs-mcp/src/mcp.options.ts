import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { FactoryProvider, ModuleMetadata } from "@nestjs/common";

import type { McpCredential } from "./credentials.js";

export interface McpModuleOptions {
  credentials: readonly McpCredential[];
  /** Browser origins allowed to call the endpoint. Requests without an Origin are allowed. */
  allowedOrigins?: readonly string[];
  /** Builds a fresh server per request, registering only the tools the caller may use. */
  createServer: (caller: McpCredential) => McpServer;
}

export interface McpModuleAsyncOptions {
  imports?: ModuleMetadata["imports"];
  inject?: FactoryProvider["inject"];
  useFactory: FactoryProvider<McpModuleOptions | Promise<McpModuleOptions>>["useFactory"];
}

export const MCP_MODULE_OPTIONS = Symbol("MCP_MODULE_OPTIONS");
