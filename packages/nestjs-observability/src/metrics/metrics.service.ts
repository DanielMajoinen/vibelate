import { Inject, Injectable } from "@nestjs/common";
import { MetricsRegistry } from "@app/observability";

import { METRICS_MODULE_OPTIONS } from "./metrics.constants.js";
import type { MetricsModuleOptions } from "./metrics.options.js";

@Injectable()
export class MetricsService extends MetricsRegistry {
  constructor(@Inject(METRICS_MODULE_OPTIONS) options: MetricsModuleOptions = {}) {
    super({
      collectDefaultMetrics: options.collectDefaultMetrics,
      prefix: options.metricPrefix,
    });
  }
}
