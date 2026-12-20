import { Controller, Get, HttpStatus, Inject, Res } from "@nestjs/common";
import type { Response } from "express";

import { checkReadiness } from "./health-check.js";
import { HEALTH_MODULE_OPTIONS } from "./health.constants.js";
import type { HealthModuleOptions } from "./health.options.js";

@Controller("health")
export class HealthController {
  constructor(@Inject(HEALTH_MODULE_OPTIONS) private readonly options: HealthModuleOptions) {}

  @Get(["", "live"])
  health() {
    return { status: "ok" };
  }

  @Get("ready")
  async ready(
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ status: "ok" | "unavailable" }> {
    if (await checkReadiness(this.options.readinessChecks ?? [], this.options.timeoutMs))
      return { status: "ok" };
    response.status(HttpStatus.SERVICE_UNAVAILABLE);
    return { status: "unavailable" };
  }
}
