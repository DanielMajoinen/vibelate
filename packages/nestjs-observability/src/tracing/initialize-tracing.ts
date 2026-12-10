import { registerInstrumentations } from "@opentelemetry/instrumentation";
import { NestInstrumentation } from "@opentelemetry/instrumentation-nestjs-core";
import { ZipkinExporter } from "@opentelemetry/exporter-zipkin";
import { resourceFromAttributes } from "@opentelemetry/resources";
import {
  BatchSpanProcessor,
  type SpanExporter,
  type SpanProcessor,
} from "@opentelemetry/sdk-trace-base";
import { NodeTracerProvider } from "@opentelemetry/sdk-trace-node";

const DEFAULT_ZIPKIN_ENDPOINT = "http://localhost:9411/api/v2/spans";

type TracingProvider = Pick<NodeTracerProvider, "register" | "shutdown">;

let provider: TracingProvider | undefined;
let initialized = false;

export interface NestTracingOptions {
  serviceName: string;
  enabled?: boolean;
  zipkinEndpoint?: string;
}

type Resource = ReturnType<typeof resourceFromAttributes>;

export interface NestTracingDependencies {
  createExporter(options: { serviceName: string; url: string }): SpanExporter;
  createResource(attributes: Record<string, string>): Resource;
  createSpanProcessor(exporter: SpanExporter): SpanProcessor;
  createProvider(options: { resource: Resource; spanProcessors: SpanProcessor[] }): TracingProvider;
  createInstrumentation(): NestInstrumentation;
  registerInstrumentations: typeof registerInstrumentations;
}

const defaultDependencies: NestTracingDependencies = {
  createExporter: (options) => new ZipkinExporter(options),
  createResource: (attributes) => resourceFromAttributes(attributes),
  createSpanProcessor: (exporter) => new BatchSpanProcessor(exporter),
  createProvider: (options) => new NodeTracerProvider(options),
  createInstrumentation: () => new NestInstrumentation(),
  registerInstrumentations,
};

/** Initialize Nest instrumentation before importing Nest itself so callbacks can be patched. */
export function initializeNestTracing(
  options: NestTracingOptions,
  dependencies: NestTracingDependencies = defaultDependencies,
): void {
  if (initialized) return;
  initialized = true;

  if (options.enabled !== true) return;

  const exporter = dependencies.createExporter({
    serviceName: options.serviceName,
    url: options.zipkinEndpoint ?? DEFAULT_ZIPKIN_ENDPOINT,
  });

  provider = dependencies.createProvider({
    resource: dependencies.createResource({ "service.name": options.serviceName }),
    spanProcessors: [dependencies.createSpanProcessor(exporter)],
  });

  provider.register();

  dependencies.registerInstrumentations({
    instrumentations: [dependencies.createInstrumentation()],
  });
}

export async function shutdownNestTracing(): Promise<void> {
  try {
    await provider?.shutdown();
  } catch {
    // A failed final export must not prevent the application from shutting down.
  }
}
