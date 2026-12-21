import { Inject, Injectable, type OnApplicationShutdown } from "@nestjs/common";
import { createDatabase, type DatabaseHandle } from "@app/database";

import { DATABASE_MODULE_OPTIONS } from "./database.constants.js";
import type { DatabaseModuleOptions } from "./database.options.js";

@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  readonly db: DatabaseHandle["db"];
  readonly client: DatabaseHandle["client"];

  constructor(@Inject(DATABASE_MODULE_OPTIONS) options: DatabaseModuleOptions) {
    const database = createDatabase(options.databaseUrl);
    this.db = database.db;
    this.client = database.client;
  }

  async onApplicationShutdown(): Promise<void> {
    await this.client.end({ timeout: 5 });
  }
}
