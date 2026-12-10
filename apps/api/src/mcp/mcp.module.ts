import { McpModule } from "@app/nestjs-mcp";
import { Module } from "@nestjs/common";

import { APP_CONFIG, type AppConfig } from "../configuration/configuration.js";
import { ItemsModule } from "../items/items.module.js";
import { ItemsService } from "../items/items.service.js";
import { createMcpServer } from "./tools.js";

@Module({
  imports: [
    McpModule.forRootAsync({
      imports: [ItemsModule],
      inject: [APP_CONFIG, ItemsService],
      useFactory: (config: AppConfig, items: ItemsService) => ({
        credentials: config.mcpCredentials,
        allowedOrigins: config.mcpAllowedOrigins,
        createServer: (caller) => createMcpServer(items, caller),
        // >>> module:public-mcp
        publicListener:
          config.mcpPublicPort === undefined
            ? undefined
            : { port: config.mcpPublicPort, host: config.host },
        // <<< module:public-mcp
      }),
    }),
  ],
})
export class AppMcpModule {}
