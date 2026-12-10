import { type DynamicModule, Module } from "@nestjs/common";

import { McpRequestHandler } from "./mcp-request.handler.js";
import { McpController } from "./mcp.controller.js";
import {
  MCP_MODULE_OPTIONS,
  type McpModuleAsyncOptions,
  type McpModuleOptions,
} from "./mcp.options.js";
import { PublicMcpListener } from "./public-mcp.listener.js";

const providers = [McpRequestHandler, PublicMcpListener];

@Module({})
export class McpModule {
  static forRoot(options: McpModuleOptions): DynamicModule {
    return {
      module: McpModule,
      controllers: [McpController],
      providers: [{ provide: MCP_MODULE_OPTIONS, useValue: options }, ...providers],
      exports: [PublicMcpListener],
    };
  }

  static forRootAsync(options: McpModuleAsyncOptions): DynamicModule {
    return {
      module: McpModule,
      imports: options.imports,
      controllers: [McpController],
      providers: [
        { provide: MCP_MODULE_OPTIONS, inject: options.inject, useFactory: options.useFactory },
        ...providers,
      ],
      exports: [PublicMcpListener],
    };
  }
}
