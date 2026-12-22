import { describe, expect, it } from "vitest";

import { loadConfiguration } from "./configuration.js";

const productionEnvironment = {
  NODE_ENV: "production",
  // >>> module:database
  DATABASE_URL: "postgres://user:password@postgres:5432/app",
  // <<< module:database
  // >>> module:mcp
  MCP_CREDENTIALS: JSON.stringify([{ token: "p".repeat(40), subject: "agent", scopes: ["read"] }]),
  // <<< module:mcp
};

describe("loadConfiguration", () => {
  it("runs locally with no environment", () => {
    const config = loadConfiguration({});
    expect(config.production).toBe(false);
    expect(config.port).toBe(3000);
  });

  it("accepts a complete production environment", () => {
    expect(loadConfiguration(productionEnvironment).production).toBe(true);
  });
  // >>> module:home-assistant

  it("treats empty variables as unset, as Compose passes them", () => {
    const config = loadConfiguration({
      ...productionEnvironment,
      MQTT_URL: "",
      MQTT_USERNAME: "",
      HA_NODE_ID: "",
    });
    expect(config.mqttUrl).toBeUndefined();
    expect(config.mqttUsername).toBeUndefined();
    expect(config.haNodeId).toBe("app_template");
  });
  // <<< module:home-assistant
  // >>> module:database

  it("requires DATABASE_URL in production", () => {
    expect(() => loadConfiguration({ ...productionEnvironment, DATABASE_URL: undefined })).toThrow(
      /DATABASE_URL/,
    );
    expect(() => loadConfiguration({ ...productionEnvironment, DATABASE_URL: "" })).toThrow(
      /DATABASE_URL/,
    );
  });
  // <<< module:database
  // >>> module:mcp

  it("requires real MCP credentials in production", () => {
    expect(() =>
      loadConfiguration({ ...productionEnvironment, MCP_CREDENTIALS: undefined }),
    ).toThrow(/MCP_CREDENTIALS/);
    const placeholder = JSON.stringify([
      { token: "replace-me-production-token-000000", subject: "x", scopes: ["read"] },
    ]);
    expect(() =>
      loadConfiguration({ ...productionEnvironment, MCP_CREDENTIALS: placeholder }),
    ).toThrow(/placeholder/);
  });
  // >>> module:public-mcp

  it("keeps MCP tailnet-only unless a public port is set", () => {
    expect(loadConfiguration({}).mcpPublicPort).toBeUndefined();
    expect(loadConfiguration({ MCP_PUBLIC_PORT: "3001" }).mcpPublicPort).toBe(3001);
    expect(() => loadConfiguration({ MCP_PUBLIC_PORT: "3000" })).toThrow(/differ from PORT/);
  });

  it("requires a public credential for the public port in production", () => {
    const withPort = { ...productionEnvironment, MCP_PUBLIC_PORT: "3001" };
    expect(() => loadConfiguration(withPort)).toThrow(/marked public/);
    const credentials = JSON.stringify([
      { token: "p".repeat(40), subject: "claude", scopes: ["read"], public: true },
    ]);
    expect(loadConfiguration({ ...withPort, MCP_CREDENTIALS: credentials }).mcpPublicPort).toBe(
      3001,
    );
  });
  // <<< module:public-mcp
  // <<< module:mcp
});
