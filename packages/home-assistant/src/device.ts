import type { MqttConnection } from "./connection.js";

export type EntityComponent = "sensor" | "binary_sensor";
export type EntityState = string | number | boolean;

export interface EntityDefinition {
  /** Stable key; becomes part of the unique ID and topics. Never rename once deployed. */
  key: string;
  component: EntityComponent;
  name: string;
  deviceClass?: string;
  stateClass?: "measurement" | "total" | "total_increasing";
  unit?: string;
  icon?: string;
  entityCategory?: "diagnostic" | "config";
}

export interface DeviceDefinition {
  /** MQTT-safe identifier, for example `app_template`. Also the device identifier. */
  nodeId: string;
  name: string;
  manufacturer?: string;
  model?: string;
  softwareVersion?: string;
  /** Home Assistant's discovery prefix; `homeassistant` unless changed in HA. */
  discoveryPrefix?: string;
  entities: readonly EntityDefinition[];
}

/** Home Assistant MQTT discovery config, using its snake_case keys. */
export interface DiscoveryPayload {
  name: string;
  has_entity_name: boolean;
  unique_id: string;
  state_topic: string;
  availability_topic: string;
  device: {
    identifiers: string[];
    name: string;
    manufacturer?: string;
    model?: string;
    sw_version?: string;
  };
  device_class?: string;
  state_class?: string;
  unit_of_measurement?: string;
  icon?: string;
  entity_category?: string;
}

/**
 * Publishes a device and its entities through MQTT discovery, re-announcing
 * whenever the broker connection or Home Assistant restarts.
 */
export class HomeAssistantDevice {
  readonly availabilityTopic: string;
  private readonly prefix: string;
  private readonly states = new Map<string, string>();

  constructor(
    private readonly connection: MqttConnection,
    private readonly definition: DeviceDefinition,
  ) {
    this.prefix = definition.discoveryPrefix ?? "homeassistant";
    this.availabilityTopic = `${definition.nodeId}/availability`;
  }

  start(): void {
    this.connection.onConnect(() => {
      this.connection.subscribe(`${this.prefix}/status`);
      this.announce();
    });
    this.connection.onMessage((topic, payload) => {
      if (topic === `${this.prefix}/status` && payload === "online") this.announce();
    });
  }

  setState(key: string, value: EntityState): void {
    const entity = this.entity(key);
    const payload = entity.component === "binary_sensor" ? (value ? "ON" : "OFF") : String(value);
    this.states.set(key, payload);
    this.connection.publish(this.stateTopic(key), payload, true);
  }

  async stop(): Promise<void> {
    this.connection.publish(this.availabilityTopic, "offline", true);
    await this.connection.end();
  }

  discoveryTopic(entity: EntityDefinition): string {
    return `${this.prefix}/${entity.component}/${this.definition.nodeId}/${entity.key}/config`;
  }

  stateTopic(key: string): string {
    return `${this.definition.nodeId}/${key}/state`;
  }

  discoveryPayload(entity: EntityDefinition): DiscoveryPayload {
    const { nodeId, name, manufacturer, model, softwareVersion } = this.definition;
    const device: DiscoveryPayload["device"] = { identifiers: [nodeId], name };
    if (manufacturer) device.manufacturer = manufacturer;
    if (model) device.model = model;
    if (softwareVersion) device.sw_version = softwareVersion;
    const payload: DiscoveryPayload = {
      name: entity.name,
      has_entity_name: true,
      unique_id: `${nodeId}_${entity.key}`,
      state_topic: this.stateTopic(entity.key),
      availability_topic: this.availabilityTopic,
      device,
    };
    if (entity.deviceClass) payload.device_class = entity.deviceClass;
    if (entity.stateClass) payload.state_class = entity.stateClass;
    if (entity.unit) payload.unit_of_measurement = entity.unit;
    if (entity.icon) payload.icon = entity.icon;
    if (entity.entityCategory) payload.entity_category = entity.entityCategory;
    return payload;
  }

  private announce(): void {
    for (const entity of this.definition.entities) {
      this.connection.publish(
        this.discoveryTopic(entity),
        JSON.stringify(this.discoveryPayload(entity)),
        true,
      );
    }
    this.connection.publish(this.availabilityTopic, "online", true);
    for (const [key, payload] of this.states) {
      this.connection.publish(this.stateTopic(key), payload, true);
    }
  }

  private entity(key: string): EntityDefinition {
    const entity = this.definition.entities.find((candidate) => candidate.key === key);
    if (!entity) throw new Error(`Unknown Home Assistant entity "${key}"`);
    return entity;
  }
}
