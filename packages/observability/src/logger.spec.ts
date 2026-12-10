import { describe, expect, it } from "vitest";

import { StructuredLogger } from "./logger.js";

describe("StructuredLogger", () => {
  it("writes a JSON envelope and redacts sensitive fields", () => {
    const lines: string[] = [];
    const logger = new StructuredLogger("test-service", (line) => lines.push(line));

    logger.info(
      {
        component: "webhook.accept",
        delivery_id: "delivery-1",
        description: "private transaction description",
        nested: { authorization: "secret" },
        count: 2,
      },
      "webhook accepted",
    );

    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? "")).toMatchObject({
      level: "info",
      service: "test-service",
      component: "webhook.accept",
      delivery_id: "delivery-1",
      description: "[REDACTED]",
      nested: { authorization: "[REDACTED]" },
      count: 2,
      msg: "webhook accepted",
    });
  });

  it("serializes errors without emitting stack traces", () => {
    const lines: string[] = [];
    const logger = new StructuredLogger("test-service", (line) => lines.push(line));

    logger.error({}, "operation failed", new TypeError("failure"));

    expect(JSON.parse(lines[0] ?? "").error).toEqual({
      kind: "TypeError",
    });
  });
});
