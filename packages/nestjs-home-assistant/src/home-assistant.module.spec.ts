import "reflect-metadata";

import type { MqttConnection } from "@app/home-assistant";
import { NestFactory } from "@nestjs/core";
import { describe, expect, it } from "vitest";

import { HomeAssistantModule } from "./home-assistant.module.js";
import { HomeAssistantService } from "./home-assistant.service.js";

const device = {
  nodeId: "demo",
  name: "Demo",
  entities: [{ key: "count", component: "sensor" as const, name: "Count" }],
};

function recordingConnection() {
  const topics: string[] = [];
  let ended = false;
  const connection: MqttConnection = {
    publish: (topic) => topics.push(topic),
    subscribe: () => undefined,
    onConnect: (listener) => listener(),
    onMessage: () => undefined,
    end: async () => {
      ended = true;
    },
  };
  return { connection, topics, isEnded: () => ended };
}

describe("HomeAssistantModule", () => {
  it("is a no-op without an MQTT URL", async () => {
    const context = await NestFactory.createApplicationContext(
      HomeAssistantModule.forRootAsync({ useFactory: () => ({ device }) }),
      { logger: false },
    );
    await context.init();
    const service = context.get(HomeAssistantService);
    expect(service.enabled).toBe(false);
    expect(() => service.setState("count", 1)).not.toThrow();
    await context.close();
  });

  it("announces on bootstrap and goes offline on shutdown", async () => {
    const recording = recordingConnection();
    const context = await NestFactory.createApplicationContext(
      HomeAssistantModule.forRootAsync({
        useFactory: () => ({ device, connection: recording.connection }),
      }),
      { logger: false },
    );
    await context.init();
    context.get(HomeAssistantService).setState("count", 2);
    expect(recording.topics).toEqual([
      "homeassistant/sensor/demo/count/config",
      "demo/availability",
      "demo/count/state",
    ]);
    await context.close();
    expect(recording.topics.at(-1)).toBe("demo/availability");
    expect(recording.isEnded()).toBe(true);
  });
});
