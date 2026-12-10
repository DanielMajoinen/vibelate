import { NestStructuredLogger } from "@app/nestjs-observability";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { NestFactory } from "@nestjs/core";

import { AppModule } from "./app.module.js";

export async function createApplication(): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    abortOnError: false,
    logger: new NestStructuredLogger({ service: "api" }),
  });
  app.disable("x-powered-by");
  return app;
}
