import { Controller, Get, Header, Inject } from "@nestjs/common";

import { MetricsService } from "./metrics.service.js";

@Controller()
export class MetricsController {
  constructor(@Inject(MetricsService) private readonly registry: MetricsService) {}

  @Get()
  @Header("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
  metrics(): Promise<string> {
    return this.registry.metrics();
  }
}
