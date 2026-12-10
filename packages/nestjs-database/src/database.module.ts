import { type DynamicModule, Module, type Provider } from "@nestjs/common";

import { DATABASE_MODULE_OPTIONS } from "./database.constants.js";
import type { DatabaseModuleAsyncOptions, DatabaseModuleOptions } from "./database.options.js";
import { DatabaseService } from "./database.service.js";

@Module({})
export class DatabaseModule {
  static forRoot(options: DatabaseModuleOptions): DynamicModule {
    return DatabaseModule.register({ provide: DATABASE_MODULE_OPTIONS, useValue: options });
  }

  static forRootAsync(options: DatabaseModuleAsyncOptions): DynamicModule {
    return DatabaseModule.register(
      {
        provide: DATABASE_MODULE_OPTIONS,
        inject: options.inject,
        useFactory: options.useFactory,
      },
      options.imports,
    );
  }

  private static register(
    optionsProvider: Provider,
    imports?: DynamicModule["imports"],
  ): DynamicModule {
    return {
      module: DatabaseModule,
      global: true,
      imports,
      providers: [optionsProvider, DatabaseService],
      exports: [DatabaseService],
    };
  }
}
