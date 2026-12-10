import { Module, type DynamicModule, type Provider } from "@nestjs/common";
import { RouterModule } from "@nestjs/core";

import { METRICS_MODULE_OPTIONS } from "./metrics.constants.js";
import { MetricsController } from "./metrics.controller.js";
import type { MetricsModuleOptions } from "./metrics.options.js";
import { MetricsService } from "./metrics.service.js";

@Module({})
export class MetricsModule {
  static forRoot(options: MetricsModuleOptions = {}): DynamicModule {
    return MetricsModule.register({ provide: METRICS_MODULE_OPTIONS, useValue: options }, options);
  }

  private static register(optionsProvider: Provider, options: MetricsModuleOptions): DynamicModule {
    const endpointPath = options?.endpointPath ?? "metrics";
    return {
      module: MetricsModule,
      global: true,
      imports: [RouterModule.register([{ path: endpointPath, module: MetricsModule }])],
      controllers: [MetricsController],
      providers: [optionsProvider, MetricsService],
      exports: [MetricsService],
    };
  }
}
