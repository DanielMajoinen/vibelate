import { type DynamicModule, Module } from "@nestjs/common";

import { McpController } from "./mcp.controller.js";
import {
  MCP_MODULE_OPTIONS,
  type McpModuleAsyncOptions,
  type McpModuleOptions,
} from "./mcp.options.js";

@Module({})
export class McpModule {
  static forRoot(options: McpModuleOptions): DynamicModule {
    return {
      module: McpModule,
      controllers: [McpController],
      providers: [{ provide: MCP_MODULE_OPTIONS, useValue: options }],
    };
  }

  static forRootAsync(options: McpModuleAsyncOptions): DynamicModule {
    return {
      module: McpModule,
      imports: options.imports,
      controllers: [McpController],
      providers: [
        { provide: MCP_MODULE_OPTIONS, inject: options.inject, useFactory: options.useFactory },
      ],
    };
  }
}
