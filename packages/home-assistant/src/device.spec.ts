import { describe, expect, it } from "vitest";

import type { MqttConnection } from "./connection.js";
import { HomeAssistantDevice } from "./device.js";

class FakeConnection implements MqttConnection {
  readonly published: Array<{ topic: string; payload: string; retain: boolean }> = [];
  readonly subscriptions: string[] = [];
  ended = false;
  private connectListeners: Array<() => void> = [];
  private messageListeners: Array<(topic: string, payload: string) => void> = [];

  publish(topic: string, payload: string, retain: boolean): void {
    this.published.push({ topic, payload, retain });
  }
  subscribe(topic: string): void {
    this.subscriptions.push(topic);
  }
  onConnect(listener: () => void): void {
    this.connectListeners.push(listener);
  }
  onMessage(listener: (topic: string, payload: string) => void): void {
    this.messageListeners.push(listener);
  }
  async end(): Promise<void> {
    this.ended = true;
  }
  connect(): void {
    for (const listener of this.connectListeners) listener();
  }
  receive(topic: string, payload: string): void {
    for (const listener of this.messageListeners) listener(topic, payload);
  }
  topics(): string[] {
    return this.published.map((message) => message.topic);
  }
}

function setup() {
  const connection = new FakeConnection();
  const device = new HomeAssistantDevice(connection, {
    nodeId: "demo",
    name: "Demo",
    entities: [
      { key: "count", component: "sensor", name: "Count", stateClass: "measurement" },
      { key: "healthy", component: "binary_sensor", name: "Healthy", deviceClass: "problem" },
    ],
  });
  device.start();
  return { connection, device };
}

describe("HomeAssistantDevice", () => {
  it("announces discovery, availability and Home Assistant status subscription on connect", () => {
    const { connection } = setup();
    connection.connect();

    expect(connection.subscriptions).toEqual(["homeassistant/status"]);
    expect(connection.topics()).toEqual([
      "homeassistant/sensor/demo/count/config",
      "homeassistant/binary_sensor/demo/healthy/config",
      "demo/availability",
    ]);
    expect(connection.published.every((message) => message.retain)).toBe(true);
    const config = JSON.parse(connection.published[0]!.payload);
    expect(config).toMatchObject({
      unique_id: "demo_count",
      state_topic: "demo/count/state",
      availability_topic: "demo/availability",
      state_class: "measurement",
      device: { identifiers: ["demo"], name: "Demo" },
    });
  });

  it("formats states and republishes them when Home Assistant restarts", () => {
    const { connection, device } = setup();
    device.setState("count", 3);
    device.setState("healthy", false);
    expect(connection.published.slice(-2).map((message) => message.payload)).toEqual(["3", "OFF"]);

    connection.published.length = 0;
    connection.receive("homeassistant/status", "online");
    expect(connection.topics()).toContain("demo/count/state");
    expect(connection.topics()).toContain("demo/healthy/state");

    connection.published.length = 0;
    connection.receive("homeassistant/status", "offline");
    expect(connection.published).toEqual([]);
  });

  it("rejects unknown entities and marks itself offline on stop", async () => {
    const { connection, device } = setup();
    expect(() => device.setState("missing", 1)).toThrow(/Unknown/);
    await device.stop();
    expect(connection.published.at(-1)).toEqual({
      topic: "demo/availability",
      payload: "offline",
      retain: true,
    });
    expect(connection.ended).toBe(true);
  });
});
