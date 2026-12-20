import type { FactoryProvider, ModuleMetadata } from "@nestjs/common";

import type { HealthCheck } from "./health-check.js";

export interface HealthModuleOptions {
  readinessChecks?: HealthCheck[];
  /** Longest a readiness probe waits for its checks. Defaults to 2000ms. */
  timeoutMs?: number;
}

export interface HealthModuleAsyncOptions {
  imports?: ModuleMetadata["imports"];
  inject?: FactoryProvider["inject"];
  useFactory: FactoryProvider["useFactory"];
}
