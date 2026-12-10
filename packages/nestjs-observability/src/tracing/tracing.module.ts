import { type DynamicModule, Module } from "@nestjs/common";

import { TracingService } from "./tracing.service.js";

@Module({})
export class TracingModule {
  static forRoot(): DynamicModule {
    return {
      module: TracingModule,
      providers: [TracingService],
    };
  }
}
