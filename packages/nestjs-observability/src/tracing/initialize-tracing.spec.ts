import { beforeEach, describe, expect, it, vi } from "vitest";

import type { SpanExporter, SpanProcessor } from "@opentelemetry/sdk-trace-base";
import type { NestTracingDependencies, NestTracingOptions } from "./initialize-tracing.js";

const resourceFromAttributes = vi.fn();
const zipkinExporter = vi.fn<(options: { serviceName: string; url: string }) => SpanExporter>();
const batchSpanProcessor = vi.fn<(exporter: SpanExporter) => SpanProcessor>();
const nodeTracerProvider = vi.fn<
  (options: { resource: object; spanProcessors: SpanProcessor[] }) => {
    register(): void;
    shutdown(): Promise<void>;
  }
>();
const registerInstrumentations = vi.fn();
const nestInstrumentation = vi.fn();
const provider = {
  register: vi.fn(),
  shutdown: vi.fn<() => Promise<void>>(),
};

function dependencies(): NestTracingDependencies {
  return {
    createExporter: zipkinExporter,
    createResource: resourceFromAttributes,
    createSpanProcessor: batchSpanProcessor,
    createProvider: (providerOptions) => {
      nodeTracerProvider(providerOptions);
      return provider;
    },
    createInstrumentation: nestInstrumentation,
    registerInstrumentations,
  };
}

function options(enabled: boolean): NestTracingOptions {
  return { enabled, serviceName: "api-test" };
}

describe("tracing bootstrap", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    provider.shutdown.mockResolvedValue(undefined);
    resourceFromAttributes.mockReturnValue({});
    // SAFETY: The fake exporter is only passed through the dependency seam in these tests.
    zipkinExporter.mockReturnValue({} as SpanExporter);
    // SAFETY: The fake processor is only passed through the dependency seam in these tests.
    batchSpanProcessor.mockReturnValue({} as SpanProcessor);
    nestInstrumentation.mockReturnValue({});
  });

  it("registers the Nest instrumentation with its configured provider", async () => {
    const resource = {};
    resourceFromAttributes.mockReturnValue(resource);

    const { initializeNestTracing } = await import("./initialize-tracing.js");
    initializeNestTracing(
      {
        enabled: true,
        serviceName: "api-test",
        zipkinEndpoint: "http://zipkin.test/spans",
      },
      dependencies(),
    );

    expect(zipkinExporter).toHaveBeenCalledWith({
      serviceName: "api-test",
      url: "http://zipkin.test/spans",
    });
    expect(resourceFromAttributes).toHaveBeenCalledWith({ "service.name": "api-test" });
    expect(batchSpanProcessor).toHaveBeenCalledWith(expect.anything());
    expect(nodeTracerProvider).toHaveBeenCalledWith({
      resource,
      spanProcessors: [expect.anything()],
    });
    expect(provider.register).toHaveBeenCalledOnce();
    expect(nestInstrumentation).toHaveBeenCalledOnce();
    expect(registerInstrumentations).toHaveBeenCalledWith({
      instrumentations: [expect.anything()],
    });
  });

  it("initializes only once", async () => {
    const { initializeNestTracing } = await import("./initialize-tracing.js");

    initializeNestTracing(options(true), dependencies());
    initializeNestTracing({ ...options(true), serviceName: "ignored" }, dependencies());

    expect(nodeTracerProvider).toHaveBeenCalledOnce();
    expect(zipkinExporter).toHaveBeenCalledWith({
      serviceName: "api-test",
      url: "http://localhost:9411/api/v2/spans",
    });
  });

  it("shuts down the configured provider", async () => {
    const { initializeNestTracing, shutdownNestTracing } = await import("./initialize-tracing.js");
    initializeNestTracing(options(true), dependencies());

    await shutdownNestTracing();

    expect(provider.shutdown).toHaveBeenCalledOnce();
  });

  it("does not block application shutdown when span export fails", async () => {
    provider.shutdown.mockRejectedValueOnce(new Error("Zipkin is unavailable"));
    const { initializeNestTracing, shutdownNestTracing } = await import("./initialize-tracing.js");
    initializeNestTracing(options(true), dependencies());

    await expect(shutdownNestTracing()).resolves.toBeUndefined();

    expect(provider.shutdown).toHaveBeenCalledOnce();
  });

  it("does not initialize tracing when disabled", async () => {
    const { initializeNestTracing, shutdownNestTracing } = await import("./initialize-tracing.js");
    initializeNestTracing(options(false), dependencies());

    await shutdownNestTracing();

    expect(zipkinExporter).not.toHaveBeenCalled();
    expect(nodeTracerProvider).not.toHaveBeenCalled();
    expect(registerInstrumentations).not.toHaveBeenCalled();
    expect(provider.shutdown).not.toHaveBeenCalled();
  });
});
