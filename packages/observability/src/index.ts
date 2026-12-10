import { collectDefaultMetrics, Counter, Gauge, Histogram, Registry } from "prom-client";

export { Counter, Gauge, Histogram };
export { StructuredLogger, type LogFields, type LogValue, type LoggerOptions } from "./logger.js";

export interface MetricsRegistryOptions {
  prefix?: string;
  collectDefaultMetrics?: boolean;
}

export class MetricsRegistry extends Registry {
  constructor(options: MetricsRegistryOptions = {}) {
    super();
    if (options.collectDefaultMetrics !== false) {
      collectDefaultMetrics({
        prefix: options.prefix ?? "app_",
        register: this,
      });
    }
  }

  counter(name: string, help: string, labelNames: readonly string[] = []): Counter {
    return new Counter({
      help,
      labelNames: [...labelNames],
      name,
      registers: [this],
    });
  }

  gauge(name: string, help: string, labelNames: readonly string[] = []): Gauge {
    return new Gauge({
      help,
      labelNames: [...labelNames],
      name,
      registers: [this],
    });
  }

  histogram(
    name: string,
    help: string,
    labelNames: readonly string[] = [],
    buckets?: number[],
  ): Histogram {
    return new Histogram({
      buckets,
      help,
      labelNames: [...labelNames],
      name,
      registers: [this],
    });
  }
}
