import { connectMqtt, type EntityState, HomeAssistantDevice } from "@app/home-assistant";
import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from "@nestjs/common";

import {
  HOME_ASSISTANT_MODULE_OPTIONS,
  type HomeAssistantModuleOptions,
} from "./home-assistant.options.js";

@Injectable()
export class HomeAssistantService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(HomeAssistantService.name);
  private device: HomeAssistantDevice | undefined;
  // States set before bootstrap (or while disabled) are kept and flushed on start.
  private readonly pending = new Map<string, EntityState>();

  constructor(
    @Inject(HOME_ASSISTANT_MODULE_OPTIONS) private readonly options: HomeAssistantModuleOptions,
  ) {}

  get enabled(): boolean {
    return this.device !== undefined;
  }

  onApplicationBootstrap(): void {
    const { mqttUrl, username, password, device, connection } = this.options;
    if (!connection && !mqttUrl) {
      this.logger.log("MQTT_URL is not set; Home Assistant publishing is disabled");
      return;
    }
    this.device = new HomeAssistantDevice(
      connection ??
        connectMqtt({
          url: mqttUrl ?? "",
          clientId: `${device.nodeId}-${process.pid}`,
          username,
          password,
          will: { topic: `${device.nodeId}/availability`, payload: "offline" },
        }),
      device,
    );
    this.device.start();
    for (const [key, value] of this.pending) this.device.setState(key, value);
    this.pending.clear();
  }

  /** Publishes an entity state. Safe to call when publishing is disabled. */
  setState(key: string, value: EntityState): void {
    if (this.device) this.device.setState(key, value);
    else this.pending.set(key, value);
  }

  async onApplicationShutdown(): Promise<void> {
    await this.device?.stop();
  }
}
