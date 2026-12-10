import { beforeEach, describe, expect, it, vi } from "vitest";

import { trace } from "@opentelemetry/api";

const startActiveSpan = vi.fn();
const tracer = { startActiveSpan, startSpan: vi.fn() };
const getTracer = vi.spyOn(trace, "getTracer").mockReturnValue(tracer);

describe("TraceSpan", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getTracer.mockReturnValue(tracer);
    startActiveSpan.mockImplementation(async (_name, callback) =>
      callback({
        end: vi.fn(),
        recordException: vi.fn(),
        setStatus: vi.fn(),
      }),
    );
  });

  it("creates a successful span around the method", async () => {
    const { TraceSpan } = await import("./trace-span.decorator.js");
    const method = vi.fn().mockResolvedValue("result");
    const descriptor = { value: method };

    TraceSpan("example.span")({}, "example", descriptor);
    const result = await descriptor.value("argument");
    const span = await startActiveSpan.mock.results[0]?.value;

    expect(result).toBe("result");
    expect(method).toHaveBeenCalledWith("argument");
    expect(startActiveSpan).toHaveBeenCalledWith("example.span", expect.any(Function));
    expect(span).toBeDefined();
  });

  it("records failures and rethrows them", async () => {
    const { TraceSpan } = await import("./trace-span.decorator.js");
    const failure = new Error("failed");
    const method = vi.fn().mockRejectedValue(failure);
    const descriptor = { value: method };

    TraceSpan("example.span")({}, "example", descriptor);

    await expect(descriptor.value()).rejects.toBe(failure);
  });
});
