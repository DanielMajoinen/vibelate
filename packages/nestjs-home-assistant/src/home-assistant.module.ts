import { type DynamicModule, Module } from "@nestjs/common";

import {
  HOME_ASSISTANT_MODULE_OPTIONS,
  type HomeAssistantModuleAsyncOptions,
} from "./home-assistant.options.js";
import { HomeAssistantService } from "./home-assistant.service.js";

@Module({})
export class HomeAssistantModule {
  static forRootAsync(options: HomeAssistantModuleAsyncOptions): DynamicModule {
    return {
      module: HomeAssistantModule,
      global: true,
      imports: options.imports,
      providers: [
        {
          provide: HOME_ASSISTANT_MODULE_OPTIONS,
          inject: options.inject,
          useFactory: options.useFactory,
        },
        HomeAssistantService,
      ],
      exports: [HomeAssistantService],
    };
  }
}
