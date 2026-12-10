import { type DynamicModule, Module } from "@nestjs/common";

import { HEALTH_MODULE_OPTIONS } from "./health.constants.js";
import { HealthController } from "./health.controller.js";
import type { HealthModuleAsyncOptions, HealthModuleOptions } from "./health.options.js";

@Module({})
export class HealthModule {
  static forRoot(options: HealthModuleOptions = {}): DynamicModule {
    return {
      module: HealthModule,
      controllers: [HealthController],
      providers: [{ provide: HEALTH_MODULE_OPTIONS, useValue: options }],
    };
  }

  static forRootAsync(options: HealthModuleAsyncOptions): DynamicModule {
    return {
      module: HealthModule,
      imports: options.imports,
      controllers: [HealthController],
      providers: [
        {
          provide: HEALTH_MODULE_OPTIONS,
          inject: options.inject,
          useFactory: options.useFactory,
        },
      ],
    };
  }
}
