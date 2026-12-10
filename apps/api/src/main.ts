import "reflect-metadata";

import { initializeNestTracing } from "@app/nestjs-observability/tracing";
import { waitForNestShutdown } from "@app/nestjs-runtime";

import { APP_CONFIG, type AppConfig } from "./configuration/configuration.js";

async function main(): Promise<void> {
  initializeNestTracing({
    enabled: process.env.TRACING_ENABLED === "true",
    serviceName: process.env.OTEL_SERVICE_NAME ?? "app-template-api",
    zipkinEndpoint: process.env.OTEL_EXPORTER_ZIPKIN_ENDPOINT,
  });
  // Imported after tracing so instrumentation can patch Nest.
  const { createApplication } = await import("./create-application.js");
  const app = await createApplication();
  const config = app.get<AppConfig>(APP_CONFIG);
  await app.listen(config.port, config.host);
  await waitForNestShutdown(app);
}

void main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : "API startup failed"}\n`);
  process.exitCode = 1;
});
