import { Global, Module } from "@nestjs/common";

import { APP_CONFIG, loadConfiguration } from "./configuration.js";

@Global()
@Module({
  providers: [{ provide: APP_CONFIG, useFactory: () => loadConfiguration(process.env) }],
  exports: [APP_CONFIG],
})
export class ConfigurationModule {}
