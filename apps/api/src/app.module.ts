// >>> module:database
import { DatabaseModule, DatabaseService } from "@app/nestjs-database";
// <<< module:database
import { HealthModule } from "@app/nestjs-health";
import { MetricsModule, TracingModule } from "@app/nestjs-observability";
import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";

// >>> module:database
import { APP_CONFIG, type AppConfig } from "./configuration/configuration.js";
// <<< module:database
import { ConfigurationModule } from "./configuration/configuration.module.js";
import { EventsModule } from "./events/events.module.js";
// >>> module:home-assistant
import { AppHomeAssistantModule } from "./home-assistant/home-assistant.module.js";
// <<< module:home-assistant
import { ItemsModule } from "./items/items.module.js";
// >>> module:mcp
import { AppMcpModule } from "./mcp/mcp.module.js";
// <<< module:mcp
import { SameOriginGuard } from "./shared/same-origin.guard.js";

@Module({
  imports: [
    ConfigurationModule,
    // >>> module:database
    DatabaseModule.forRootAsync({
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({ databaseUrl: config.databaseUrl }),
    }),
    // <<< module:database
    MetricsModule.forRoot(),
    TracingModule.forRoot(),
    // >>> module:database
    HealthModule.forRootAsync({
      inject: [DatabaseService],
      useFactory: (database: DatabaseService) => ({
        readinessChecks: [{ check: async () => void (await database.client`select 1`) }],
      }),
    }),
    // <<< module:database
    // >>> !module:database
    // HealthModule.forRoot(),
    // <<< !module:database
    EventsModule,
    ItemsModule,
    // >>> module:mcp
    AppMcpModule,
    // <<< module:mcp
    // >>> module:home-assistant
    AppHomeAssistantModule,
    // <<< module:home-assistant
  ],
  providers: [{ provide: APP_GUARD, useClass: SameOriginGuard }],
})
export class AppModule {}
