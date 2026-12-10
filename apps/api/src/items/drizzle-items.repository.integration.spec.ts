import { migrateDatabase } from "@app/database";
import { DatabaseService } from "@app/nestjs-database";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DrizzleItemsRepository } from "./drizzle-items.repository.js";

describe("DrizzleItemsRepository", () => {
  let container: StartedPostgreSqlContainer;
  let database: DatabaseService;

  beforeAll(async () => {
    container = await new PostgreSqlContainer("postgres:18-alpine").start();
    await migrateDatabase(container.getConnectionUri());
    // Migrations are idempotent.
    await migrateDatabase(container.getConnectionUri());
    database = new DatabaseService({ databaseUrl: container.getConnectionUri() });
  }, 120_000);

  afterAll(async () => {
    await database?.onApplicationShutdown();
    await container?.stop();
  });

  it("persists, counts and lists items newest first", async () => {
    const repository = new DrizzleItemsRepository(database);
    await repository.create("first");
    await repository.create("second");

    expect(await repository.count()).toBe(2);
    expect((await repository.list(10)).map((item) => item.name)).toEqual(["second", "first"]);
  });
});
