import { z } from "zod";
// >>> module:mcp
import { isPlaceholderToken, mcpCredentialsSchema } from "@app/nestjs-mcp";
// <<< module:mcp

export const APP_CONFIG = Symbol("APP_CONFIG");

// Local development works with no environment at all; production must supply secrets.
const DEVELOPMENT_DEFAULTS = {
  // >>> module:database
  DATABASE_URL: "postgres://app_template:app_template@localhost:5432/app_template",
  // <<< module:database
  // >>> module:mcp
  MCP_CREDENTIALS: JSON.stringify([
    {
      token: "replace-me-local-development-token",
      subject: "local-development",
      scopes: ["read", "write"],
    },
  ]),
  // <<< module:mcp
};

const environmentSchema = z.object({
  NODE_ENV: z.string().default("development"),
  APP_VERSION: z.string().default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  // >>> module:database
  DATABASE_URL: z.url(),
  // <<< module:database
  // >>> module:mcp
  MCP_CREDENTIALS: mcpCredentialsSchema,
  MCP_ALLOWED_ORIGINS: z.string().default(""),
  // >>> module:public-mcp
  // Second listener for the public reverse proxy; unset keeps MCP tailnet-only.
  MCP_PUBLIC_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  // <<< module:public-mcp
  // <<< module:mcp
  // >>> module:home-assistant
  MQTT_URL: z.url().optional(),
  MQTT_USERNAME: z.string().optional(),
  MQTT_PASSWORD: z.string().optional(),
  HA_DISCOVERY_PREFIX: z.string().default("homeassistant"),
  HA_NODE_ID: z
    .string()
    .regex(/^[a-z0-9_]+$/)
    .default("app_template"),
  // <<< module:home-assistant
});

export type AppConfig = ReturnType<typeof loadConfiguration>;

export function loadConfiguration(processEnvironment: NodeJS.ProcessEnv) {
  // Compose passes an unset optional variable as an empty string (`${MQTT_URL:-}`).
  const environment = Object.fromEntries(
    Object.entries(processEnvironment).filter(([, value]) => value !== ""),
  );
  const production = environment.NODE_ENV === "production";
  const env = environmentSchema.parse(
    production ? environment : { ...DEVELOPMENT_DEFAULTS, ...environment },
  );
  // >>> module:mcp
  if (production && env.MCP_CREDENTIALS.some((entry) => isPlaceholderToken(entry.token))) {
    throw new Error("MCP_CREDENTIALS must not contain placeholder tokens in production");
  }
  // >>> module:public-mcp
  if (env.MCP_PUBLIC_PORT !== undefined) {
    if (env.MCP_PUBLIC_PORT === env.PORT) {
      throw new Error("MCP_PUBLIC_PORT must differ from PORT");
    }
    if (production && !env.MCP_CREDENTIALS.some((entry) => entry.public)) {
      throw new Error("MCP_PUBLIC_PORT requires at least one MCP credential marked public");
    }
  }
  // <<< module:public-mcp
  // <<< module:mcp
  return {
    production,
    version: env.APP_VERSION,
    host: env.HOST,
    port: env.PORT,
    // >>> module:database
    databaseUrl: env.DATABASE_URL,
    // <<< module:database
    // >>> module:mcp
    mcpCredentials: env.MCP_CREDENTIALS,
    mcpAllowedOrigins: env.MCP_ALLOWED_ORIGINS.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    // >>> module:public-mcp
    mcpPublicPort: env.MCP_PUBLIC_PORT,
    // <<< module:public-mcp
    // <<< module:mcp
    // >>> module:home-assistant
    mqttUrl: env.MQTT_URL,
    mqttUsername: env.MQTT_USERNAME,
    mqttPassword: env.MQTT_PASSWORD,
    haDiscoveryPrefix: env.HA_DISCOVERY_PREFIX,
    haNodeId: env.HA_NODE_ID,
    // <<< module:home-assistant
  };
}
