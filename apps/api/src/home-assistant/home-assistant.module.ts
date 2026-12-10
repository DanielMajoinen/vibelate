import {
  type EntityDefinition,
  HomeAssistantModule,
  HomeAssistantService,
} from "@app/nestjs-home-assistant";
import { Inject, Injectable, Logger, Module, type OnApplicationBootstrap } from "@nestjs/common";

import { APP_CONFIG, type AppConfig } from "../configuration/configuration.js";
import { ItemsModule } from "../items/items.module.js";
import { ItemsService } from "../items/items.service.js";

// Entity keys are part of Home Assistant unique IDs: add new ones, never rename.
export const entities: readonly EntityDefinition[] = [
  {
    key: "item_count",
    component: "sensor",
    name: "Item count",
    stateClass: "measurement",
    icon: "mdi:format-list-bulleted",
  },
];

/** Mirrors application state into Home Assistant entities. */
@Injectable()
export class ItemsHomeAssistantBridge implements OnApplicationBootstrap {
  private readonly logger = new Logger(ItemsHomeAssistantBridge.name);

  constructor(
    @Inject(ItemsService) private readonly items: ItemsService,
    @Inject(HomeAssistantService) private readonly homeAssistant: HomeAssistantService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    this.items.onChange(() => void this.publish());
    await this.publish();
  }

  private async publish(): Promise<void> {
    try {
      this.homeAssistant.setState("item_count", await this.items.count());
    } catch {
      // Reporting must never break the application.
      this.logger.warn("Could not publish Home Assistant state");
    }
  }
}

@Module({
  imports: [
    ItemsModule,
    HomeAssistantModule.forRootAsync({
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({
        mqttUrl: config.mqttUrl,
        username: config.mqttUsername,
        password: config.mqttPassword,
        device: {
          nodeId: config.haNodeId,
          name: "App Template",
          model: "app-template",
          softwareVersion: config.version,
          discoveryPrefix: config.haDiscoveryPrefix,
          entities,
        },
      }),
    }),
  ],
  providers: [ItemsHomeAssistantBridge],
})
export class AppHomeAssistantModule {}
