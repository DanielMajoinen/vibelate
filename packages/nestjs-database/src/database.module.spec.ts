import "reflect-metadata";

import postgres from "postgres";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as database from "@app/database";
import type { DatabaseHandle } from "@app/database";
import { DatabaseModule } from "./database.module.js";
import { DatabaseService } from "./database.service.js";

const createDatabase = vi.spyOn(database, "createDatabase");

const DATABASE_URL = "postgres://database.test/app";
const TEST_DATABASE_URL = Symbol("TEST_DATABASE_URL");

@Module({
  providers: [{ provide: TEST_DATABASE_URL, useValue: DATABASE_URL }],
  exports: [TEST_DATABASE_URL],
})
class TestConfigurationModule {}

describe("DatabaseModule", () => {
  let end: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    createDatabase.mockReset();
    const client = postgres(DATABASE_URL);
    end = vi.spyOn(client, "end").mockResolvedValue(undefined);
    // SAFETY: The module test verifies wiring and never queries the database handle.
    const db = {} as DatabaseHandle["db"];
    createDatabase.mockReturnValue({ client, db });
  });

  it("only provides the database through a configured global module", async () => {
    const unconfiguredContext = await NestFactory.createApplicationContext(DatabaseModule, {
      logger: false,
    });

    expect(() => unconfiguredContext.get(DatabaseService, { strict: false })).toThrow();
    await unconfiguredContext.close();

    const configuredModule = DatabaseModule.forRoot({ databaseUrl: DATABASE_URL });
    expect(configuredModule.global).toBe(true);

    const context = await NestFactory.createApplicationContext(configuredModule, { logger: false });
    expect(context.get(DatabaseService)).toBeInstanceOf(DatabaseService);
    expect(createDatabase).toHaveBeenCalledWith(DATABASE_URL);

    await context.close();
    expect(end).toHaveBeenCalledOnce();
    expect(end).toHaveBeenCalledWith({ timeout: 5 });
  });

  it("resolves asynchronous options through dependency injection", async () => {
    const context = await NestFactory.createApplicationContext(
      DatabaseModule.forRootAsync({
        imports: [TestConfigurationModule],
        inject: [TEST_DATABASE_URL],
        useFactory: (databaseUrl: string) => ({ databaseUrl }),
      }),
      { logger: false },
    );

    expect(context.get(DatabaseService)).toBeInstanceOf(DatabaseService);
    expect(createDatabase).toHaveBeenCalledWith(DATABASE_URL);

    await context.close();
  });
});
