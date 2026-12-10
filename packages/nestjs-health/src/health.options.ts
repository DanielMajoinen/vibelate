import type { FactoryProvider, ModuleMetadata } from "@nestjs/common";

import type { HealthCheck } from "./health-check.js";

export interface HealthModuleOptions {
  readinessChecks?: HealthCheck[];
}

export interface HealthModuleAsyncOptions {
  imports?: ModuleMetadata["imports"];
  inject?: FactoryProvider["inject"];
  useFactory: FactoryProvider["useFactory"];
}
