import { describe, expect, it } from "vitest";

import { HealthController } from "./health.controller.js";

describe("HealthController", () => {
  it("always reports liveness", () => {
    const controller = new HealthController({});
    expect(controller.health()).toEqual({ status: "ok" });
  });

  it("reports liveness without readiness checks", () => {
    expect(new HealthController({}).health()).toEqual({ status: "ok" });
  });

  it("reports unavailable when a readiness check fails", async () => {
    let status = 200;
    const response = { status: (code: number) => (status = code) };
    const controller = new HealthController({
      readinessChecks: [{ check: async () => Promise.reject(new Error("offline")) }],
    });

    // SAFETY: The response double implements the status method consumed by the controller.
    await controller.ready(response as never);
    expect(status).toBe(503);
  });

  it("reports ready when all readiness checks pass", async () => {
    // SAFETY: The response double implements the status method consumed by the controller.
    const result = await new HealthController({
      readinessChecks: [{ check: async () => undefined }],
    }).ready({ status: () => undefined } as never);

    expect(result).toEqual({ status: "ok" });
  });

  it("aggregates readiness checks and hides failures", async () => {
    let successfulCheckRan = false;
    let status = 200;
    const controller = new HealthController({
      readinessChecks: [
        {
          check: async () => {
            successfulCheckRan = true;
          },
        },
        { check: async () => Promise.reject(new Error("offline")) },
      ],
    });

    // SAFETY: The response double implements the status method consumed by the controller.
    const result = await controller.ready({ status: (code: number) => (status = code) } as never);

    expect(successfulCheckRan).toBe(true);
    expect(result).toEqual({ status: "unavailable" });
    expect(status).toBe(503);
  });
});
