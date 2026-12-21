import { describe, expect, it } from "vitest";

import { type LogValue, StructuredLogger } from "./logger.js";

type CyclicNode = { name: string; self?: CyclicNode; child?: { parent: CyclicNode } };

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

  it("replaces circular objects instead of overflowing the stack", () => {
    const lines: string[] = [];
    const logger = new StructuredLogger("test-service", (line) => lines.push(line));
    const parent: CyclicNode = { name: "parent" };
    parent.self = parent;
    parent.child = { parent };

    logger.info({ parent }, "cyclic");

    expect(JSON.parse(lines[0] ?? "").parent).toEqual({
      name: "parent",
      self: "[Circular]",
      child: { parent: "[Circular]" },
    });
  });

  it("replaces circular arrays", () => {
    const lines: string[] = [];
    const logger = new StructuredLogger("test-service", (line) => lines.push(line));
    const items: LogValue[] = ["a"];
    items.push(items);

    logger.info({ items }, "cyclic");

    expect(JSON.parse(lines[0] ?? "").items).toEqual(["a", "[Circular]"]);
  });

  it("serializes shared non-circular references in full", () => {
    const lines: string[] = [];
    const logger = new StructuredLogger("test-service", (line) => lines.push(line));
    const shared = { id: 1 };

    logger.info({ left: { shared }, right: { shared }, list: [shared, shared] }, "diamond");

    expect(JSON.parse(lines[0] ?? "")).toMatchObject({
      left: { shared: { id: 1 } },
      right: { shared: { id: 1 } },
      list: [{ id: 1 }, { id: 1 }],
    });
  });
});
