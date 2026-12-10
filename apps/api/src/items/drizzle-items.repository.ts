import { schema } from "@app/database";
import { DatabaseService } from "@app/nestjs-database";
import { Inject, Injectable } from "@nestjs/common";
import { count, desc } from "drizzle-orm";

import { type Item, ItemsRepository } from "./items.repository.js";

@Injectable()
export class DrizzleItemsRepository extends ItemsRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  async list(limit: number): Promise<Item[]> {
    const rows = await this.database.db
      .select()
      .from(schema.items)
      .orderBy(desc(schema.items.createdAt))
      .limit(limit);
    return rows.map(toItem);
  }

  async create(name: string): Promise<Item> {
    const [row] = await this.database.db.insert(schema.items).values({ name }).returning();
    if (!row) throw new Error("Insert returned no row");
    return toItem(row);
  }

  async count(): Promise<number> {
    const [row] = await this.database.db.select({ value: count() }).from(schema.items);
    return row?.value ?? 0;
  }
}

function toItem(row: typeof schema.items.$inferSelect): Item {
  return { id: row.id, name: row.name, createdAt: row.createdAt.toISOString() };
}
