import { describe, expect, it } from "vitest";

import { MetricsService } from "./metrics.service.js";

describe("MetricsService", () => {
  it("uses configured registry options", async () => {
    const metrics = new MetricsService({
      collectDefaultMetrics: false,
      metricPrefix: "test_",
    });
    metrics.counter("test_requests_total", "Requests.").inc();

    await expect(metrics.metrics()).resolves.toContain("# TYPE test_requests_total counter");
    await expect(metrics.metrics()).resolves.not.toContain("# TYPE test_nodejs_version_info");
  });
});
