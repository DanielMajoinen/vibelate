import "reflect-metadata";

import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { ExpressAdapter } from "@nestjs/platform-express";
import express from "express";
import { afterEach, describe, expect, it } from "vitest";

import { MetricsModule } from "./metrics.module.js";

@Module({
  imports: [
    MetricsModule.forRoot({ endpointPath: "internal/metrics", collectDefaultMetrics: false }),
  ],
})
class TestModule {}

describe("MetricsModule", () => {
  let app: Awaited<ReturnType<typeof NestFactory.create>> | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it("serves metrics at the configured endpoint", async () => {
    app = await NestFactory.create(TestModule, new ExpressAdapter(express()), { logger: false });
    await app.init();

    const server = app.getHttpServer();
    const address = await new Promise<number>((resolve) => {
      server.listen(0, "127.0.0.1", () => {
        // SAFETY: Listening on an ephemeral TCP port guarantees the address has a port.
        resolve((server.address() as { port: number }).port);
      });
    });
    const response = await fetch(`http://127.0.0.1:${address}/internal/metrics`);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^text\/plain;.*version=0\.0\.4/);
  });
});
