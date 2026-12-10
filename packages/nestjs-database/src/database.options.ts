import type { FactoryProvider, ModuleMetadata } from "@nestjs/common";

export interface DatabaseModuleOptions {
  databaseUrl: string;
}

export interface DatabaseModuleAsyncOptions {
  imports?: ModuleMetadata["imports"];
  inject?: FactoryProvider["inject"];
  useFactory: FactoryProvider<DatabaseModuleOptions>["useFactory"];
}
