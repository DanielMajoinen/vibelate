import { describe, expect, it } from "vitest";

import { InMemoryItemsRepository } from "./in-memory-items.repository.js";
import { ItemsService } from "./items.service.js";

describe("ItemsService", () => {
  it("creates trimmed items, lists newest first and notifies listeners", async () => {
    const service = new ItemsService(new InMemoryItemsRepository());
    let changes = 0;
    service.onChange(() => {
      changes += 1;
    });

    await service.create("  first ");
    await service.create("second");

    expect((await service.list()).map((item) => item.name)).toEqual(["second", "first"]);
    expect(await service.count()).toBe(2);
    expect(changes).toBe(2);
  });

  it("rejects blank names", async () => {
    const service = new ItemsService(new InMemoryItemsRepository());
    await expect(service.create("   ")).rejects.toThrow();
  });
});
