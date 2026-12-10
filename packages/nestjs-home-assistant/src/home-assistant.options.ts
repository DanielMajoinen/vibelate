import type { DeviceDefinition, MqttConnection } from "@app/home-assistant";
import type { FactoryProvider, ModuleMetadata } from "@nestjs/common";

export interface HomeAssistantModuleOptions {
  /** `mqtt://host:1883`. When absent the service is a no-op, so local dev needs no broker. */
  mqttUrl?: string;
  username?: string;
  password?: string;
  device: DeviceDefinition;
  /** Test seam: supply a connection instead of dialling `mqttUrl`. */
  connection?: MqttConnection;
}

export interface HomeAssistantModuleAsyncOptions {
  imports?: ModuleMetadata["imports"];
  inject?: FactoryProvider["inject"];
  useFactory: FactoryProvider<HomeAssistantModuleOptions>["useFactory"];
}

export const HOME_ASSISTANT_MODULE_OPTIONS = Symbol("HOME_ASSISTANT_MODULE_OPTIONS");
